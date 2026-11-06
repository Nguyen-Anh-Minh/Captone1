import {
  BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException,
  PayloadTooLargeException, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { User } from '../users/entities/user.entity';
import { cvFileProblem, detectCvMimeType } from './domain/cv-file-policy';
import { Cv, CvVersion } from './entities/cv.entity';

interface ExtractedSkill {
  id: number;
  name: string;
  confidence: number | null;
  evidence: string | null;
  proficiency: number | null;
}

interface CvSkillExtraction {
  versionId: string;
  status: string;
  skills: ExtractedSkill[];
}

interface CvProfileData {
  versionId: string;
  status: string;
  sections: Record<string, string>;
}

/** The bucket key is the file's real location: it never leaves the server (ADR-08), only signed URLs do. */
function withoutStorageKey({ storageKey: _key, ...version }: CvVersion): Omit<CvVersion, 'storageKey'> {
  return version;
}

@Injectable()
export class CvsService {
  constructor(
    private readonly ds: DataSource,
    private readonly storage: StorageService,
    private readonly profiles: ProfileService,
    @InjectRepository(Cv) private readonly cvs: Repository<Cv>,
    @InjectRepository(CvVersion) private readonly versions: Repository<CvVersion>,
    private readonly ai: AiClient,
  ) {}

  async list(studentId: string) {
    const cvs = await this.cvs.find({
      where: { studentId, deletedAt: IsNull() }, relations: { versions: true }, order: { createdAt: 'DESC' },
    });
    return cvs.map((cv) => ({ ...cv, versions: cv.versions.map(withoutStorageKey) }));
  }

  /** Keep one active CV container per student. Lock the account row to serialize concurrent creates. */
  async create(studentId: string, name: string) {
    const normalizedName = name.trim();
    if (!normalizedName) throw new BadRequestException('CV name is required');
    return this.ds.transaction(async (em) => {
      const account = await em.getRepository(User).createQueryBuilder('user')
        .select('user.id').where('user.id = :studentId', { studentId })
        .setLock('pessimistic_write').getOne();
      if (!account) throw new NotFoundException('Student account not found');

      const existing = await em.getRepository(Cv).findOneBy({ studentId, deletedAt: IsNull() });
      if (existing) {
        throw new ConflictException('You already have an active CV. Upload a new version to update it.');
      }
      const repo = em.getRepository(Cv);
      return repo.save(repo.create({ studentId, name: normalizedName, isDefault: false, deletedAt: null }));
    });
  }

  async rename(studentId: string, cvId: string, name: string) {
    const normalizedName = name.trim();
    if (!normalizedName) throw new BadRequestException('CV name is required');
    const cv = await this.owned(studentId, cvId);
    cv.name = normalizedName;
    return this.cvs.save(cv);
  }

  /** Soft-delete the active CV; versions stay intact for existing application references. */
  async remove(studentId: string, cvId: string): Promise<void> {
    const cv = await this.owned(studentId, cvId);
    cv.deletedAt = new Date();
    await this.cvs.save(cv);
    await this.profiles.clearCvData(studentId);
  }

  giveConsent(studentId: string) { return this.profiles.giveAiConsent(studentId); }

  async owned(studentId: string, cvId: string) {
    const cv = await this.cvs.findOneBy({ id: cvId, deletedAt: IsNull() });
    if (!cv) throw new NotFoundException();
    if (cv.studentId !== studentId) throw new ForbiddenException();
    return cv;
  }

  /**
   * ST-05 / SYS-01: validate -> store file -> insert version + outbox event in ONE transaction
   * -> return 202 immediately. The AI Service parses in the background.
   */
  async upload(studentId: string, cvId: string, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('File is required');
    if (!(await this.profiles.hasAiConsent(studentId))) throw new HttpException('Accept the AI processing notice first', 428);
    await this.owned(studentId, cvId);
    const problem = cvFileProblem(file);
    if (problem === 'TOO_LARGE') throw new PayloadTooLargeException('Max 5 MB');
    if (problem === 'UNSUPPORTED_TYPE') {
      throw new UnsupportedMediaTypeException('Không nhận diện được tệp. Vui lòng chọn PDF hoặc DOCX hợp lệ, không chỉ đổi tên phần mở rộng.');
    }
    const mimeType = detectCvMimeType(file)!;

    const storageKey = `cv/${studentId}/${randomUUID()}`; // never derived from the user's file name
    await this.storage.put(storageKey, file.buffer, mimeType);

    return this.ds.transaction(async (em) => {
      const { max } = await em.getRepository(CvVersion).createQueryBuilder('v')
        .select('COALESCE(MAX(v.version_no), 0)', 'max').where('v.cv_id = :cvId', { cvId }).getRawOne();
      const version = await em.getRepository(CvVersion).save(em.getRepository(CvVersion).create({
        cvId, versionNo: Number(max) + 1, storageKey, mimeType, fileSize: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'), parseStatus: 'UPLOADED',
      }));
      await enqueueEvent(em, 'cv.uploaded', { cvVersionId: version.id, storageKey, mimeType });
      return { versionId: version.id, versionNo: version.versionNo, parseStatus: version.parseStatus };
    });
  }

  /** A CV version with its owner; activeOnly is for new matches/applications, not historical reads. */
  async findVersionWithOwner(versionId: string, activeOnly = false): Promise<{ version: CvVersion; studentId: string } | null> {
    const version = await this.versions.findOne({ where: { id: versionId }, relations: { cv: true } });
    if (!version || (activeOnly && version.cv.deletedAt !== null)) return null;
    return { version, studentId: version.cv.studentId };
  }

  async version(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const v = await this.versions.findOneBy({ id: versionId, cvId });
    if (!v) throw new NotFoundException();
    return { ...withoutStorageKey(v), downloadUrl: await this.storage.signedUrl(v.storageKey) };
  }

  async extractedSkills(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const version = await this.versions.findOneBy({ id: versionId, cvId });
    if (!version) throw new NotFoundException();
    return this.ai.get<CvSkillExtraction>(`/internal/ai/cv-versions/${encodeURIComponent(versionId)}/extracted-skills`);
  }

  /** Auto-imports the factual sections and skill presence from a successfully parsed CV version. */
  async syncParsedProfile(versionId: string) {
    const found = await this.findVersionWithOwner(versionId, true);
    if (!found || found.version.parseStatus !== 'PARSED') return;
    const data = await this.ai.get<CvProfileData>(`/internal/ai/cv-versions/${encodeURIComponent(versionId)}/profile-data`);
    const extraction = await this.ai.get<CvSkillExtraction>(`/internal/ai/cv-versions/${encodeURIComponent(versionId)}/extracted-skills`);
    if (data.status !== 'PARSED' || extraction.status !== 'PARSED') return;
    await this.profiles.syncFromParsedCv(found.studentId, versionId, data.sections, extraction.skills.map((skill) => skill.id));
  }

  async applyExtractedSkills(
    studentId: string,
    cvId: string,
    versionId: string,
    selected: Array<{ skillId: number; proficiency: number; years?: number }>,
  ) {
    await this.owned(studentId, cvId);
    const version = await this.versions.findOneBy({ id: versionId, cvId });
    if (!version) throw new NotFoundException();
    const extraction = await this.extractedSkills(studentId, cvId, versionId);
    if (extraction.status !== 'PARSED') throw new ConflictException('CV analysis is not complete');

    const extractedIds = new Set(extraction.skills.map((skill) => skill.id));
    if (selected.some((skill) => !extractedIds.has(skill.skillId))) {
      throw new BadRequestException('Selected skills must come from this CV version');
    }
    return this.profiles.replaceSkillsFromCv(studentId, versionId, selected);
  }
}

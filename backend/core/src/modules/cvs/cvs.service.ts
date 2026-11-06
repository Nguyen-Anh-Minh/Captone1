import {
  BadRequestException, ForbiddenException, HttpException, Injectable, NotFoundException,
  PayloadTooLargeException, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { cvFileProblem } from './domain/cv-file-policy';
import { Cv, CvVersion } from './entities/cv.entity';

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
  ) {}

  async list(studentId: string) {
    const cvs = await this.cvs.find({
      where: { studentId, deletedAt: IsNull() }, relations: { versions: true }, order: { createdAt: 'DESC' },
    });
    return cvs.map((cv) => ({ ...cv, versions: cv.versions.map(withoutStorageKey) }));
  }

  create(studentId: string, name: string) { return this.cvs.save(this.cvs.create({ studentId, name, isDefault: false })); }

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
    if (problem === 'UNSUPPORTED_TYPE') throw new UnsupportedMediaTypeException('Only PDF or DOCX');

    const storageKey = `cv/${studentId}/${randomUUID()}`; // never derived from the user's file name
    await this.storage.put(storageKey, file.buffer, file.mimetype);

    return this.ds.transaction(async (em) => {
      const { max } = await em.getRepository(CvVersion).createQueryBuilder('v')
        .select('COALESCE(MAX(v.version_no), 0)', 'max').where('v.cv_id = :cvId', { cvId }).getRawOne();
      const version = await em.getRepository(CvVersion).save(em.getRepository(CvVersion).create({
        cvId, versionNo: Number(max) + 1, storageKey, mimeType: file.mimetype, fileSize: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'), parseStatus: 'UPLOADED',
      }));
      await enqueueEvent(em, 'cv.uploaded', { cvVersionId: version.id, storageKey, mimeType: file.mimetype });
      return { versionId: version.id, versionNo: version.versionNo, parseStatus: version.parseStatus };
    });
  }

  /** A CV version with its owner, or null; callers decide between 403 and 404. */
  async findVersionWithOwner(versionId: string): Promise<{ version: CvVersion; studentId: string } | null> {
    const version = await this.versions.findOne({ where: { id: versionId }, relations: { cv: true } });
    return version ? { version, studentId: version.cv.studentId } : null;
  }

  async version(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const v = await this.versions.findOneBy({ id: versionId, cvId });
    if (!v) throw new NotFoundException();
    return { ...withoutStorageKey(v), downloadUrl: await this.storage.signedUrl(v.storageKey) };
  }
}

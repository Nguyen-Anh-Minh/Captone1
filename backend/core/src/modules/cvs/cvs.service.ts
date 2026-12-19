import {
  BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, Logger, NotFoundException,
  PayloadTooLargeException, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import { DataSource, IsNull, LessThan, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { User } from '../users/entities/user.entity';
import { cvFileProblem, detectCvMimeType, explainCvFileRejection } from './domain/cv-file-policy';
import { docxProblem } from './domain/docx-inspection';
import { CvAccessLog, CvAccessPurpose } from './entities/cv-access-log.entity';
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

/** Projects, achievements, GPA, certificates, experience extracted from one CV version (AI Service). */
export interface CvHighlights {
  source: 'AI' | 'RULES';
  summary: string | null;
  gpa: string | null;
  education: { school: string; degree: string | null; period: string | null; gpa: string | null }[];
  experience: { role: string; organization: string | null; period: string | null; highlights: string[] }[];
  projects: { name: string; role: string | null; period: string | null; technologies: string[]; description: string | null }[];
  achievements: string[];
  certifications: { name: string; issuer: string | null; year: string | null }[];
  activities: string[];
  languages: string[];
}

/** The part of the highlights a student can correct and confirm (cv_confirmed_data.data). */
export type ReviewedCvData = Pick<CvHighlights, 'education' | 'experience' | 'certifications'>;

export function emptyHighlights(): CvHighlights {
  return {
    source: 'RULES', summary: null, gpa: null, education: [], experience: [], projects: [], achievements: [],
    certifications: [], activities: [], languages: [],
  };
}

/** mysql2 returns JSON columns parsed; a string can still arrive through some drivers/mocks. */
export function parseReviewed(raw: unknown): ReviewedCvData {
  const v = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Partial<ReviewedCvData> | null;
  return { education: v?.education ?? [], experience: v?.experience ?? [], certifications: v?.certifications ?? [] };
}

/** READY: AI result; PENDING: being built in the background; FAILED / SKIPPED: rule-based view only. */
export type HighlightsStatus = 'READY' | 'PENDING' | 'FAILED' | 'SKIPPED';

const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const DOCX_MESSAGES: Record<string, string> = {
  NOT_A_DOCX: 'Tệp không phải tài liệu Word (.docx) hợp lệ. Vui lòng xuất lại CV từ Word hoặc Google Docs.',
  TOO_MANY_ENTRIES: 'Tệp DOCX có cấu trúc bất thường (quá nhiều thành phần). Vui lòng xuất lại CV hoặc dùng PDF.',
  EXPANDS_TOO_MUCH: 'Tệp DOCX khi giải nén quá lớn (trên 50 MB). Vui lòng nén ảnh trong CV hoặc dùng PDF.',
};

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
  private readonly logger = new Logger(CvsService.name);

  constructor(
    private readonly ds: DataSource,
    private readonly storage: StorageService,
    private readonly profiles: ProfileService,
    @InjectRepository(Cv) private readonly cvs: Repository<Cv>,
    @InjectRepository(CvVersion) private readonly versions: Repository<CvVersion>,
    @InjectRepository(CvAccessLog) private readonly accessLogs: Repository<CvAccessLog>,
    private readonly ai: AiClient,
  ) {}

  async list(studentId: string) {
    const cvs = await this.cvs.find({
      where: { studentId, deletedAt: IsNull() }, relations: { versions: true }, order: { createdAt: 'DESC' },
    });

    // The CV parser can finish while Core's RabbitMQ consumer is reconnecting. In that case
    // the CV is PARSED but the profile-sync event may have gone to the DLQ. Reconcile on the
    // next CV list request so a parsed CV is not permanently left out of the student's profile.
    const latestParsed = cvs
      .flatMap((cv) => cv.versions)
      .filter((version) => version.parseStatus === 'PARSED')
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())[0];
    if (latestParsed) {
      try {
        const profile = await this.profiles.get(studentId);
        if (profile.cvSourceVersionId !== latestParsed.id) {
          await this.syncParsedProfile(latestParsed.id);
        }
      } catch {
        // Keep CV history available if AI is temporarily unreachable; retry at the next read.
        this.logger.warn('CV-to-profile sync is pending; it will retry on the next CV list request.');
      }
    }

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
  withdrawConsent(studentId: string) { return this.profiles.withdrawAiConsent(studentId); }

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
    if (problem === 'TOO_LARGE') throw new PayloadTooLargeException('Tệp vượt quá 10 MB. Hãy nén PDF hoặc giảm độ phân giải ảnh rồi tải lại.');
    if (problem === 'UNSUPPORTED_TYPE') {
      throw new UnsupportedMediaTypeException(explainCvFileRejection(file)
        ?? 'Không nhận diện được tệp. Vui lòng chọn PDF, DOCX hoặc ảnh JPG/PNG hợp lệ, không chỉ đổi tên phần mở rộng.');
    }
    const mimeType = detectCvMimeType(file)!;
    // Only a Word file is checked as a Word file (images and PDFs are not ZIP containers).
    const docx = mimeType === DOCX_MIME_TYPE ? docxProblem(file.buffer) : null;
    if (docx) throw new UnsupportedMediaTypeException(DOCX_MESSAGES[docx]);

    const storageKey = `cv/${studentId}/${randomUUID()}`; // never derived from the user's file name
    await this.storage.put(storageKey, file.buffer, mimeType);

    try {
      return await this.saveVersion(cvId, storageKey, mimeType, file);
    } catch (err) {
      // The file went to storage before the transaction; no version references it now, so remove it (best-effort).
      try { await this.storage.delete(storageKey); } catch (e) {
        this.logger.warn(`orphan CV file not removed: ${(e as Error).message}`);
      }
      throw err;
    }
  }

  private saveVersion(cvId: string, storageKey: string, mimeType: string, file: Express.Multer.File) {
    return this.ds.transaction(async (em) => {
      // Serialise uploads to the same CV: lock its row first, so MAX(version_no) below is read only after any other
      // upload to this CV has committed (InnoDB takes the read snapshot at the first non-locking read, i.e. after the
      // lock). Without it, parallel uploads read the same MAX and all but one fail with ER_DUP_ENTRY (R-M0-02).
      await em.query('SELECT id FROM cvs WHERE id = ? FOR UPDATE', [cvId]);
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
  /** Newest PARSED version of the student's active CV, or null. Used when the profile sync has not caught up yet. */
  async latestParsedVersionId(studentId: string): Promise<string | null> {
    const v = await this.versions.findOne({
      where: { parseStatus: 'PARSED', cv: { studentId, deletedAt: IsNull() } }, relations: { cv: true }, order: { versionNo: 'DESC' },
    });
    return v?.id ?? null;
  }

  async findVersionWithOwner(versionId: string, activeOnly = false): Promise<{ version: CvVersion; studentId: string } | null> {
    const version = await this.versions.findOne({ where: { id: versionId }, relations: { cv: true } });
    if (!version || (activeOnly && version.cv.deletedAt !== null)) return null;
    return { version, studentId: version.cv.studentId };
  }

  async version(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const v = await this.versions.findOneBy({ id: versionId, cvId });
    if (!v) throw new NotFoundException();
    return { ...withoutStorageKey(v), downloadUrl: await this.downloadUrlFor(v, { userId: studentId, role: 'STUDENT' }, 'OWNER_DOWNLOAD') };
  }

  /**
   * Signed 5-minute link (ADR-08) after the caller's ownership check, recorded in cv_access_logs (S6).
   * null once the file was deleted by the retention job.
   */
  async downloadUrlFor(version: CvVersion, actor: { userId: string; role: 'STUDENT' | 'BUSINESS' | 'ADMIN' },
    purpose: CvAccessPurpose, applicationId: string | null = null): Promise<string | null> {
    if (version.purgedAt) return null;
    await this.accessLogs.insert({ cvVersionId: version.id, actorUserId: actor.userId, actorRole: actor.role, purpose, applicationId });
    return this.storage.signedUrl(version.storageKey);
  }

  /**
   * "Ai đã xem CV của tôi" (S6, CV_PIPELINE_PLAN D5): who opened the student's CV files through an application.
   * Read-only report joining application/job/company names; the student's own downloads are not listed.
   */
  async accessLog(studentId: string) {
    const rows: { at: Date; versionNo: number; cvName: string; jobTitle: string | null; companyName: string | null }[] = await this.ds.query(
      `SELECT l.created_at AS at, v.version_no AS versionNo, c.name AS cvName, j.title AS jobTitle, co.name AS companyName
         FROM cv_access_logs l
         JOIN cv_versions v ON v.id = l.cv_version_id
         JOIN cvs c ON c.id = v.cv_id
         LEFT JOIN applications a ON a.id = l.application_id
         LEFT JOIN job_postings j ON j.id = a.job_id
         LEFT JOIN companies co ON co.id = j.company_id
        WHERE c.student_id = ? AND l.purpose = 'APPLICATION_REVIEW'
        ORDER BY l.created_at DESC LIMIT 50`, [studentId]);
    return rows.map((r) => ({ ...r, versionNo: Number(r.versionNo) }));
  }

  /** Versions of CVs deleted before `before` whose file still exists (retention candidates, S6). */
  expiredVersions(before: Date, limit = 100) {
    return this.versions.find({
      where: { purgedAt: IsNull(), cv: { deletedAt: LessThan(before) } }, relations: { cv: true }, take: limit,
    });
  }

  /** Deletes the file; the AI Service drops the text extracted from it on `cv.purged`. Metadata stays. */
  async purgeVersion(version: CvVersion) {
    await this.storage.delete(version.storageKey);
    await this.ds.transaction(async (em) => {
      await em.getRepository(CvVersion).update(version.id, { purgedAt: new Date() });
      // The student's corrected copy is CV content too: it goes with the file (retention, S6).
      await em.query('DELETE FROM cv_confirmed_data WHERE cv_version_id = ?', [version.id]);
      await enqueueEvent(em, 'cv.purged', { cvVersionId: version.id });
    });
  }

  async extractedSkills(studentId: string, cvId: string, versionId: string) {
    await this.owned(studentId, cvId);
    const version = await this.versions.findOneBy({ id: versionId, cvId });
    if (!version) throw new NotFoundException();
    return this.ai.get<CvSkillExtraction>(`/internal/ai/cv-versions/${encodeURIComponent(versionId)}/extracted-skills`);
  }

  /** Skill ids the parser found in a version (pre-warm of question banks). Empty unless PARSED. */
  async parsedSkillIds(versionId: string): Promise<number[]> {
    const extraction = await this.ai.get<CvSkillExtraction>(`/internal/ai/cv-versions/${encodeURIComponent(versionId)}/extracted-skills`);
    return extraction.status === 'PARSED' ? extraction.skills.map((skill) => skill.id) : [];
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

  /**
   * What the AI read from the student's current CV version (the one synced into the profile), without the student's
   * corrections; none once that CV is deleted. Built in the background (P1): this only reads them, and
   * `status: PENDING` means the AI version is still coming (the rule-based one is returned meanwhile).
   * The owner's name is sent only to mask it.
   */
  async highlightsFromAi(studentId: string): Promise<{
    cvVersionId: string | null; status: HighlightsStatus | null; highlights: CvHighlights | null; otherSkills: string[];
  }> {
    const profile = await this.profiles.get(studentId);
    const versionId = profile.cvSourceVersionId;
    if (!versionId) return { cvVersionId: null, status: null, highlights: null, otherSkills: [] };
    const owner = await this.ds.getRepository(User).findOne({ where: { id: studentId }, select: ['id', 'fullName'] });
    const res = await this.ai.post<{ highlights: CvHighlights | null; highlightsStatus: HighlightsStatus | null; otherSkills?: string[] }>(
      `/internal/ai/cv-versions/${encodeURIComponent(versionId)}/highlights`, { fullName: owner?.fullName ?? null }, 15_000,
    );
    // Skills the CV lists that the dictionary does not know (ADR-0008): shown as written, not used for matching.
    return { cvVersionId: versionId, status: res.highlightsStatus ?? null, highlights: res.highlights, otherSkills: res.otherSkills ?? [] };
  }

  /**
   * Profile section "Thông tin từ CV". Education, experience and certifications the student confirmed
   * (docs/CV_REVIEW_CONFIRM_PLAN.md) replace what the AI read; `confirmedAt` says which one is shown.
   */
  async currentHighlights(studentId: string): Promise<{
    cvVersionId: string | null; status: HighlightsStatus | null; highlights: CvHighlights | null; otherSkills: string[];
    confirmedAt: Date | null;
  }> {
    const ai = await this.highlightsFromAi(studentId);
    if (!ai.cvVersionId) return { ...ai, confirmedAt: null };
    const confirmed = await this.confirmedReview(studentId, ai.cvVersionId);
    if (!confirmed) return { ...ai, confirmedAt: null };
    const base = ai.highlights ?? emptyHighlights();
    return { ...ai, highlights: { ...base, ...confirmed.data }, confirmedAt: confirmed.confirmedAt };
  }

  /** The student's confirmed copy for one CV version, or null (drafts are not shown outside the review page). */
  async confirmedReview(studentId: string, versionId: string): Promise<{ data: ReviewedCvData; confirmedAt: Date } | null> {
    const rows: { data: unknown; confirmed_at: Date | null }[] = await this.ds.query(
      'SELECT data, confirmed_at FROM cv_confirmed_data WHERE cv_version_id = ? AND student_id = ? AND confirmed_at IS NOT NULL',
      [versionId, studentId],
    );
    if (!rows.length) return null;
    return { data: parseReviewed(rows[0].data), confirmedAt: rows[0].confirmed_at as Date };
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

import { ForbiddenException, Injectable, NotFoundException, Optional, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { CompaniesService } from '../companies/companies.service';
import { NotificationsService } from '../notifications/notifications.service';
import { contentHash, isJobOpen, isSalaryRangeValid, jobDeadline, needsUpdateEvent } from './domain/job-rules';
import { GOOD_FIT_SCORE } from './domain/fit';
import { pickSectors, SECTORS, StudentSectors } from './domain/sectors';
import { JobQuery } from './dto/job-query.dto';
import { JobDto } from './dto/job.dto';
import { Bookmark } from './entities/bookmark.entity';
import { toBooleanQuery } from './domain/search-query';
import { JobPosting, JobQualification, JobSkill } from './entities/job-posting.entity';
import { normalizeQualifications, type QualificationInput } from './domain/qualifications';

/**
 * SQL predicate of isJobOpen() for query builders aliased `j` (BUSINESS_RULES §9), plus (s46) the company rule: a job is
 * shown only when its company is verified and not suspended (same rule as the AI view v_ai_open_jobs V5, migration 0043).
 */
export const OPEN_JOB_SQL = `(j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))
  AND j.company_id IN (SELECT vc.id FROM companies vc WHERE vc.verification_status = 'VERIFIED' AND vc.suspended_at IS NULL))`;
/** Sector of a job aliased `j` (ADR-0008, migration 0028): its field's sector group; an unmapped field is its own sector. */
const JOB_SECTOR_SQL = 'COALESCE((SELECT fs.sector FROM job_field_sectors fs WHERE fs.field = j.field), j.field)';

export interface TopCompany { id: string; name: string; logoUrl: string | null; industry: string | null; location: string | null; openJobs: number; }
export interface HomeSummary {
  totalJobs: number;
  fields: { field: string; jobCount: number }[];
  /** The 10 sector groups (ADR-0008) with their open jobs, then any other employer-typed sector; busiest first. */
  sectors: { sector: string; jobCount: number }[];
  topCompanies: TopCompany[];
}
export interface ApplicationCounts { applicationCount: number; newApplicationCount: number; goodFitCount: number }

export interface JobSkillRequirement {
  jobId: string;
  jobTitle: string;
  skillId: number;
  skillName: string;
  requirement: 'REQUIRED' | 'PREFERRED';
  minProficiency: number | null;
}

/** a company suspended by an Admin cannot create or edit jobs until the suspension is lifted. */
function assertNotSuspended(company: { suspendedAt: Date | null; suspensionReason: string | null }) {
  if (company.suspendedAt) {
    throw new ForbiddenException(`Doanh nghiệp đang bị tạm ngưng${company.suspensionReason ? `: ${company.suspensionReason}` : ''}. Liên hệ quản trị viên.`);
  }
}

export interface JobPublicSummary {
  id: string; title: string; companyName: string; status: string; location: string; isRemote: boolean; field: string;
  salaryMin: number | null; salaryMax: number | null;
  /** For a full job card next to the score (gold "phù hợp CV" cards). */
  jobType: string; publishedAt: Date | null; companyId: string; companyLogoUrl: string | null;
  /** Migration 0040: DATASET = real posting from a public dataset, shown with its source; nobody applies on SCIP. */
  origin: 'PLATFORM' | 'DATASET'; sourceName: string | null; sourceUrl: string | null;
  /** s43: application deadline shown on the card (null = none). */
  expiresAt: Date | null;
}

@Injectable()
export class JobsService {
  constructor(
    private readonly ds: DataSource,
    private readonly companies: CompaniesService,
    @InjectRepository(JobPosting) private readonly jobs: Repository<JobPosting>,
    @InjectRepository(Bookmark) private readonly bookmarks: Repository<Bookmark>,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  /**
   * ST-08: published jobs only. Keyword search uses the MySQL FULLTEXT ngram index
   * ft_jobs_text (ADR-03); OpenSearch can replace it later without changing the API.
   */
  async search(q: JobQuery) {
    const qb = this.jobs.createQueryBuilder('j').innerJoinAndSelect('j.company', 'c').where(OPEN_JOB_SQL);
    const query = q.q ? toBooleanQuery(q.q) : '';
    if (query) qb.andWhere('MATCH (j.title, j.description, j.requirements) AGAINST (:q IN BOOLEAN MODE)', { q: query });
    if (q.field) qb.andWhere('j.field = :field', { field: q.field });
    if (q.sector) {
      qb.andWhere(`${JOB_SECTOR_SQL} = :sector`, { sector: q.sector });
    }
    if (q.location) qb.andWhere('j.location LIKE :loc', { loc: `%${q.location}%` });
    if (q.jobType) qb.andWhere('j.job_type = :t', { t: q.jobType });
    if (q.salaryMin != null) qb.andWhere('j.salary_max >= :smin', { smin: q.salaryMin });
    if (q.salaryMax != null) qb.andWhere('j.salary_min <= :smax', { smax: q.salaryMax });
    if (q.companyId) qb.andWhere('j.company_id = :cid', { cid: q.companyId });
    if (q.origin) qb.andWhere('j.origin = :origin', { origin: q.origin });
    // A keyword in the title ranks first: without it a long description that mentions the word once came before the job itself.
    if (query && q.sort !== 'salary') {
      qb.addSelect('CASE WHEN LOCATE(:title, j.title) > 0 THEN 0 ELSE 1 END', 'title_rank').setParameter('title', q.q!.trim());
      qb.orderBy('title_rank', 'ASC');
    }
    // Property names (not column names) in orderBy: TypeORM requires them with skip/take + joins.
    if (q.sort === 'salary') qb.orderBy('j.salaryMax', 'DESC').addOrderBy('j.publishedAt', 'DESC');
    // "Mới nhất": jobs posted on SCIP first; DATASET postings (publishedAt = import time) after them ('PLATFORM' > 'DATASET').
    else qb.addOrderBy('j.origin', 'DESC').addOrderBy('j.publishedAt', 'DESC');
    const [items, total] = await qb.skip((q.page - 1) * q.size).take(q.size).getManyAndCount();
    return { items, total, page: q.page, size: q.size };
  }

  /** Home page (Figma "Trang chủ"): open jobs per field (ngành) and TOP verified companies by open jobs. */
  async homeSummary(topLimit = 8): Promise<HomeSummary> {
    const byField = await this.jobs.createQueryBuilder('j')
      .select('j.field', 'field').addSelect('COUNT(*)', 'jobCount')
      .where(OPEN_JOB_SQL).groupBy('j.field').orderBy('COUNT(*)', 'DESC').addOrderBy('j.field', 'ASC')
      .getRawMany<{ field: string; jobCount: string }>();
    const top = await this.jobs.createQueryBuilder('j').innerJoin('j.company', 'c')
      .select(['c.id AS `id`', 'c.name AS `name`', 'c.logo_url AS `logoUrl`', 'c.industry AS `industry`', 'c.location AS `location`'])
      .addSelect('COUNT(*)', 'openJobs')
      .where(OPEN_JOB_SQL).andWhere(`c.verification_status = 'VERIFIED'`)
      .groupBy('c.id').orderBy('COUNT(*)', 'DESC').addOrderBy('c.name', 'ASC').limit(topLimit)
      .getRawMany<Omit<TopCompany, 'openJobs'> & { openJobs: string }>();
    const fields = byField.map((f) => ({ field: f.field, jobCount: Number(f.jobCount) }));
    const bySector: { sector: string; jobCount: string }[] = await this.ds.query(
      `SELECT x.sector AS sector, COUNT(*) AS jobCount
         FROM (SELECT ${JOB_SECTOR_SQL} AS sector FROM job_postings j WHERE ${OPEN_JOB_SQL}) x
        GROUP BY x.sector`);
    const counts = new Map(bySector.map((r) => [r.sector, Number(r.jobCount)]));
    const industries = await this.industryNames();
    const sectors = [...new Set<string>([...industries, ...counts.keys()])]
      .map((sector) => ({ sector, jobCount: counts.get(sector) ?? 0 }))
      .filter((r) => r.jobCount > 0 || industries.includes(r.sector))
      .sort((a, b) => b.jobCount - a.jobCount || a.sector.localeCompare(b.sector));
    return {
      totalJobs: fields.reduce((sum, f) => sum + f.jobCount, 0),
      fields,
      sectors,
      topCompanies: top.map((c) => ({ ...c, openJobs: Number(c.openJobs) })),
    };
  }

  async detail(id: string) {
    const job = await this.jobs.findOne({
      where: { id }, relations: { company: true, skills: { skill: true }, qualifications: true },
    });
    if (!job || !isJobOpen(job) || job.company?.verificationStatus !== 'VERIFIED' || job.company?.suspendedAt) {
      throw new NotFoundException();
    }
    return job;
  }

  /** Employer "Tuyển dụng" list: own jobs with applicant counts (withdrawn excluded; "new" = SUBMITTED). */
  async myJobs(userId: string) {
    const company = await this.companies.findMine(userId);
    const jobs = await this.jobs.find({
      where: { companyId: company.id }, relations: { skills: { skill: true }, qualifications: true }, order: { createdAt: 'DESC' },
    });
    const counts = await this.applicationCounts(jobs.map((j) => j.id));
    return jobs.map((j) => ({ ...j, ...(counts.get(j.id) ?? { applicationCount: 0, newApplicationCount: 0, goodFitCount: 0 }) }));
  }

  /** HR-03: new postings wait for Admin moderation (AD-04). */
  async create(userId: string, dto: JobDto) {
    const company = await this.companies.findMine(userId);
    assertNotSuspended(company);
    this.checkSalary(dto);
    const qualifications = this.checkQualifications(dto.qualifications ?? []);
    const expiresAt = this.deadline(dto.expiresAt);
    const { skills, qualifications: _sent, expiresAt: _day, ...fields } = dto;
    const saved = await this.jobs.save(this.jobs.create({
      ...fields, expiresAt, companyId: company.id, isRemote: dto.isRemote ?? false, status: 'PENDING',
      contentHash: contentHash({ ...dto, qualifications }),
      skills: skills.map((s) => ({ skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })),
      qualifications,
    }));
    await this.notifications?.notify({
      userId, type: 'JOB_SUBMITTED', title: 'Tin tuyển dụng đã gửi duyệt',
      body: `"${saved.title}" đang chờ quản trị viên duyệt. Bạn sẽ nhận thông báo khi có kết quả.`, link: '/employer/jobs',
      dedupeKey: `job-submitted:${saved.id}`,
    });
    await this.notifications?.notifyAdmins({
      type: 'ADMIN_JOB_PENDING', title: 'Có tin tuyển dụng chờ duyệt',
      body: `${company.name} vừa gửi tin "${saved.title}".`, link: '/admin/moderation', dedupeKey: `admin-job-pending:${saved.id}`,
    });
    return saved;
  }

  /** HR-04: an edit of a published job publishes job.updated (re-embed, re-index, cache invalidation). */
  async update(userId: string, id: string, dto: JobDto) {
    assertNotSuspended(await this.companies.findMine(userId));
    const job = await this.findOwned(userId, id);
    this.checkSalary(dto);
    // Not sent (older form / client): keep the current qualifications. [] clears them. A list replaces them.
    const keep = dto.qualifications === undefined;
    const qualifications: QualificationInput[] = keep
      ? (await this.ds.getRepository(JobQualification).findBy({ jobId: id }))
        .map((q) => ({ kind: q.kind, name: q.name, requirement: q.requirement }))
      : this.checkQualifications(dto.qualifications ?? []);
    const hash = contentHash({ ...dto, qualifications });
    const { skills, qualifications: _sent, expiresAt: day, ...fields } = dto;
    // Not sent: the deadline stays as it is (older form). Sent: a new deadline, checked like on create.
    const deadline = day === undefined ? {} : { expiresAt: this.deadline(day) };
    await this.ds.transaction(async (em) => {
      await em.getRepository(JobPosting).update(id, { ...fields, ...deadline, contentHash: hash });
      await em.getRepository(JobSkill).delete({ jobId: id });
      await em.getRepository(JobSkill).insert(skills.map((s) => ({ jobId: id, skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })));
      if (!keep) {
        await em.getRepository(JobQualification).delete({ jobId: id });
        if (qualifications.length) {
          await em.getRepository(JobQualification).insert(qualifications.map((q) => ({ ...q, jobId: id })));
        }
      }
      if (needsUpdateEvent(job.status, job.contentHash, hash)) await enqueueEvent(em, 'job.updated', { jobId: id, contentHash: hash });
    });
    return this.jobs.findOne({ where: { id }, relations: { skills: { skill: true }, qualifications: true } });
  }

  /** HR deadline -> closing instant (domain/job-rules.ts jobDeadline); 422 with the reason when it is not allowed. */
  private deadline(day: string | undefined): Date {
    const d = jobDeadline(day);
    if (typeof d === 'string') throw new UnprocessableEntityException(d);
    return d;
  }

  async close(userId: string, id: string) {
    const job = await this.findOwned(userId, id);
    if (job.status === 'CLOSED') return;
    await this.ds.transaction(async (em) => {
      await em.getRepository(JobPosting).update(id, { status: 'CLOSED' });
      if (job.status === 'PUBLISHED') await enqueueEvent(em, 'job.closed', { jobId: id });
    });
  }

  async bookmark(studentId: string, jobId: string, on: boolean) {
    if (!on) { await this.bookmarks.delete({ studentId, jobId }); return; }
    const job = await this.detail(jobId);
    await this.bookmarks.upsert({ studentId, jobId }, ['studentId', 'jobId']);
    // One notice per saved job (dedupe), with the deadline so the candidate knows how long it stays open.
    const until = job.expiresAt ? ` Hạn nộp: ${job.expiresAt.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.` : '';
    await this.notifications?.notify({
      userId: studentId, type: 'JOB_SAVED', title: 'Đã lưu việc làm',
      body: `Bạn đã lưu "${job.title}". Xem lại trong mục Việc đã lưu.${until}`, link: `/jobs/${jobId}`,
      dedupeKey: `saved:${studentId}:${jobId}`,
    });
  }

  /** Saved jobs, newest save first, with when each was saved (the student's "Việc đã lưu"); closed jobs stay listed. */
  async savedJobs(studentId: string) {
    const { entities, raw } = await this.jobs.createQueryBuilder('j')
      .innerJoin(Bookmark, 'b', 'b.job_id = j.id AND b.student_id = :s', { s: studentId })
      .addSelect('b.created_at', 'saved_at')
      .innerJoinAndSelect('j.company', 'c').orderBy('b.created_at', 'DESC').getRawAndEntities();
    const savedAt = new Map((raw as { j_id: string; saved_at: Date }[]).map((r) => [r.j_id, r.saved_at]));
    return entities.map((j) => ({ ...j, savedAt: savedAt.get(j.id) ?? null }));
  }

  /** Moderation queue, oldest first (AD-04). */
  listPending(): Promise<JobPosting[]> {
    return this.jobs.find({ where: { status: 'PENDING' }, relations: { company: true, skills: { skill: true } }, order: { createdAt: 'ASC' } });
  }

  /**
   * Skill requirements of open jobs, for the learning roadmap (ST-12): one job, or all when jobId is omitted.
   * `sectors` (ADR-0008) keeps only jobs of those sectors; an empty list means none.
   */
  async openJobSkillRequirements(jobId?: string, sectors?: string[]): Promise<JobSkillRequirement[]> {
    if (sectors && sectors.length === 0) return [];
    const qb = this.jobs.manager.getRepository(JobSkill).createQueryBuilder('js')
      .innerJoin('js.job', 'j').innerJoin('js.skill', 's')
      .select(['js.job_id AS jobId', 'j.title AS jobTitle', 'js.skill_id AS skillId', 's.canonical_name AS skillName'])
      .addSelect(['js.requirement AS requirement', 'js.min_proficiency AS minProficiency'])
      .where(OPEN_JOB_SQL);
    if (jobId) qb.andWhere('js.job_id = :jobId', { jobId });
    if (sectors?.length) {
      qb.andWhere(`${JOB_SECTOR_SQL} IN (:...sectors)`, { sectors });
    }
    const rows = await qb.getRawMany<JobSkillRequirement>();
    return rows.map((r) => ({
      ...r,
      skillId: Number(r.skillId),
      minProficiency: r.minProficiency == null ? null : Number(r.minProficiency),
    }));
  }

  /**
   * Sectors of a student's CV (ADR-0008): from the sectors of the CV version's skills, else the sector of the
   * profile's "Lĩnh vực". Used to keep recommendations and the roadmap inside the CV's sector.
   */
  async studentSectors(cvVersionId: string | null, profileField: string | null): Promise<StudentSectors> {
    const rows: { sector: string | null }[] = cvVersionId
      ? await this.ds.query(
        `SELECT s.sector AS sector FROM cv_skills cs JOIN skills s ON s.id = cs.skill_id WHERE cs.cv_version_id = ?`, [cvVersionId])
      : [];
    return pickSectors(rows.map((r) => r.sector), await this.sectorOfField(profileField));
  }

  /** Sector of a job/profile field: its mapping (0028), the field itself when it is a sector, else null. */
  async sectorOfField(field: string | null): Promise<string | null> {
    const value = field?.trim();
    if (!value) return null;
    const [row]: { sector: string }[] = await this.ds.query(`SELECT sector FROM job_field_sectors WHERE field = ?`, [value]);
    if (row) return row.sector;
    return (await this.industryNames()).includes(value) ? value : null;
  }

  /**
   * Active industries (table `industries`, migration 0031; Admin manages them). Before that table exists — or if it
   * cannot be read — the shipped list of ADR-0008 is used so the home page never breaks.
   */
  async industryNames(): Promise<string[]> {
    try {
      const rows: { name: string }[] = await this.ds.query(`SELECT name FROM industries WHERE is_active = 1 ORDER BY display_order, name`);
      return rows.length ? rows.map((r) => r.name) : [...SECTORS];
    } catch {
      return [...SECTORS];
    }
  }

  /** Job with its company, any status; null when it does not exist. */
  findWithCompany(id: string): Promise<JobPosting | null> {
    return this.jobs.findOne({ where: { id }, relations: { company: true } });
  }

  /** Title and company of any job (used to show invitations to students). */
  /** Title and company of several jobs in one query (student invitations list). */
  async findPublicSummaries(ids: string[]): Promise<Map<string, JobPublicSummary>> {
    if (!ids.length) return new Map();
    const jobs = await this.jobs.find({ where: { id: In(ids) }, relations: { company: true } });
    return new Map(jobs.map((j) => [j.id, {
      id: j.id, title: j.title, companyName: j.company?.name ?? '', status: j.status, location: j.location, isRemote: j.isRemote, field: j.field,
      salaryMin: j.salaryMin, salaryMax: j.salaryMax,
      jobType: j.jobType, publishedAt: j.publishedAt, companyId: j.companyId, companyLogoUrl: j.company?.logoUrl ?? null,
      origin: j.origin ?? 'PLATFORM', sourceName: j.sourceName ?? null, sourceUrl: j.sourceUrl ?? null, expiresAt: j.expiresAt ?? null,
    }]));
  }

  /** A job of the employer's own company: 404 if missing, 403 if another company's. */
  async findOwned(userId: string, id: string): Promise<JobPosting> {
    const company = await this.companies.findMine(userId);
    const job = await this.jobs.findOneBy({ id });
    if (!job) throw new NotFoundException();
    if (job.companyId !== company.id) throw new ForbiddenException();
    return job;
  }

  /** Read-only aggregate over `applications` (owned by the applications module, which depends on this one). */
  private async applicationCounts(jobIds: string[]): Promise<Map<string, ApplicationCounts>> {
    if (!jobIds.length) return new Map();
    const rows: { jobId: string; total: string; fresh: string; goodFit: string | null }[] = await this.jobs.manager.query(
      `SELECT job_id AS jobId, COUNT(*) AS total, CAST(SUM(status = 'SUBMITTED') AS UNSIGNED) AS fresh,
              CAST(SUM(match_score >= ?) AS UNSIGNED) AS goodFit
         FROM applications WHERE job_id IN (?) AND status <> 'WITHDRAWN' GROUP BY job_id`,
      [GOOD_FIT_SCORE, jobIds],
    );
    return new Map(rows.map((r) => [r.jobId, {
      applicationCount: Number(r.total), newApplicationCount: Number(r.fresh), goodFitCount: Number(r.goodFit ?? 0),
    }]));
  }

  private checkSalary(dto: JobDto) {
    if (!isSalaryRangeValid(dto.salaryMin, dto.salaryMax)) throw new UnprocessableEntityException('salaryMin must be <= salaryMax');
  }

  private checkQualifications(items: QualificationInput[]): QualificationInput[] {
    const result = normalizeQualifications(items);
    if (typeof result === 'string') throw new UnprocessableEntityException(result);
    return result;
  }
}

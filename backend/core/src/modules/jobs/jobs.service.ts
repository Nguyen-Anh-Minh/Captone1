import { ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { CompaniesService } from '../companies/companies.service';
import { contentHash, isJobOpen, isSalaryRangeValid, needsUpdateEvent } from './domain/job-rules';
import { JobQuery } from './dto/job-query.dto';
import { JobDto } from './dto/job.dto';
import { Bookmark } from './entities/bookmark.entity';
import { JobPosting, JobSkill } from './entities/job-posting.entity';

/** SQL predicate of isJobOpen() for query builders aliased `j` (BUSINESS_RULES §9). */
const OPEN_JOB_SQL = `(j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3)))`;

export interface TopCompany { id: string; name: string; logoUrl: string | null; industry: string | null; location: string | null; openJobs: number; }
export interface HomeSummary { totalJobs: number; fields: { field: string; jobCount: number }[]; topCompanies: TopCompany[]; }
export interface ApplicationCounts { applicationCount: number; newApplicationCount: number; }

export interface JobSkillRequirement {
  jobId: string;
  jobTitle: string;
  skillId: number;
  skillName: string;
  requirement: 'REQUIRED' | 'PREFERRED';
  minProficiency: number | null;
}

@Injectable()
export class JobsService {
  constructor(
    private readonly ds: DataSource,
    private readonly companies: CompaniesService,
    @InjectRepository(JobPosting) private readonly jobs: Repository<JobPosting>,
    @InjectRepository(Bookmark) private readonly bookmarks: Repository<Bookmark>,
  ) {}

  /**
   * ST-08: published jobs only. Keyword search uses the MySQL FULLTEXT ngram index
   * ft_jobs_text (ADR-03); OpenSearch can replace it later without changing the API.
   */
  async search(q: JobQuery) {
    const qb = this.jobs.createQueryBuilder('j').innerJoinAndSelect('j.company', 'c').where(OPEN_JOB_SQL);
    if (q.q) qb.andWhere('MATCH (j.title, j.description, j.requirements) AGAINST (:q IN BOOLEAN MODE)', { q: q.q });
    if (q.field) qb.andWhere('j.field = :field', { field: q.field });
    if (q.location) qb.andWhere('j.location LIKE :loc', { loc: `%${q.location}%` });
    if (q.jobType) qb.andWhere('j.job_type = :t', { t: q.jobType });
    if (q.salaryMin != null) qb.andWhere('j.salary_max >= :smin', { smin: q.salaryMin });
    if (q.salaryMax != null) qb.andWhere('j.salary_min <= :smax', { smax: q.salaryMax });
    if (q.companyId) qb.andWhere('j.company_id = :cid', { cid: q.companyId });
    // Property names (not column names) in orderBy: TypeORM requires them with skip/take + joins.
    if (q.sort === 'salary') qb.orderBy('j.salaryMax', 'DESC').addOrderBy('j.publishedAt', 'DESC');
    else qb.orderBy('j.publishedAt', 'DESC');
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
    return {
      totalJobs: fields.reduce((sum, f) => sum + f.jobCount, 0),
      fields,
      topCompanies: top.map((c) => ({ ...c, openJobs: Number(c.openJobs) })),
    };
  }

  async detail(id: string) {
    const job = await this.jobs.findOne({ where: { id }, relations: { company: true, skills: { skill: true } } });
    if (!job || !isJobOpen(job)) throw new NotFoundException();
    return job;
  }

  /** Employer "Tuyển dụng" list: own jobs with applicant counts (withdrawn excluded; "new" = SUBMITTED). */
  async myJobs(userId: string) {
    const company = await this.companies.findMine(userId);
    const jobs = await this.jobs.find({ where: { companyId: company.id }, relations: { skills: { skill: true } }, order: { createdAt: 'DESC' } });
    const counts = await this.applicationCounts(jobs.map((j) => j.id));
    return jobs.map((j) => ({ ...j, ...(counts.get(j.id) ?? { applicationCount: 0, newApplicationCount: 0 }) }));
  }

  /** HR-03: new postings wait for Admin moderation (AD-04). */
  async create(userId: string, dto: JobDto) {
    const company = await this.companies.findMine(userId);
    this.checkSalary(dto);
    const { skills, ...fields } = dto;
    return this.jobs.save(this.jobs.create({
      ...fields, companyId: company.id, isRemote: dto.isRemote ?? false, status: 'PENDING', contentHash: contentHash(dto),
      skills: skills.map((s) => ({ skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })),
    }));
  }

  /** HR-04: an edit of a published job publishes job.updated (re-embed, re-index, cache invalidation). */
  async update(userId: string, id: string, dto: JobDto) {
    const job = await this.findOwned(userId, id);
    this.checkSalary(dto);
    const hash = contentHash(dto);
    const { skills, ...fields } = dto;
    await this.ds.transaction(async (em) => {
      await em.getRepository(JobPosting).update(id, { ...fields, contentHash: hash });
      await em.getRepository(JobSkill).delete({ jobId: id });
      await em.getRepository(JobSkill).insert(skills.map((s) => ({ jobId: id, skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })));
      if (needsUpdateEvent(job.status, job.contentHash, hash)) await enqueueEvent(em, 'job.updated', { jobId: id, contentHash: hash });
    });
    return this.jobs.findOne({ where: { id }, relations: { skills: { skill: true } } });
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
    if (on) { await this.detail(jobId); await this.bookmarks.upsert({ studentId, jobId }, ['studentId', 'jobId']); }
    else await this.bookmarks.delete({ studentId, jobId });
  }

  savedJobs(studentId: string) {
    return this.jobs.createQueryBuilder('j').innerJoin(Bookmark, 'b', 'b.job_id = j.id AND b.student_id = :s', { s: studentId })
      .innerJoinAndSelect('j.company', 'c').orderBy('b.created_at', 'DESC').getMany();
  }

  /** Moderation queue, oldest first (AD-04). */
  listPending(): Promise<JobPosting[]> {
    return this.jobs.find({ where: { status: 'PENDING' }, relations: { company: true, skills: { skill: true } }, order: { createdAt: 'ASC' } });
  }

  /** Skill requirements of open jobs, for the learning roadmap (ST-12): one job, or all when jobId is omitted. */
  async openJobSkillRequirements(jobId?: string): Promise<JobSkillRequirement[]> {
    const qb = this.jobs.manager.getRepository(JobSkill).createQueryBuilder('js')
      .innerJoin('js.job', 'j').innerJoin('js.skill', 's')
      .select(['js.job_id AS jobId', 'j.title AS jobTitle', 'js.skill_id AS skillId', 's.canonical_name AS skillName'])
      .addSelect(['js.requirement AS requirement', 'js.min_proficiency AS minProficiency'])
      .where(OPEN_JOB_SQL);
    if (jobId) qb.andWhere('js.job_id = :jobId', { jobId });
    const rows = await qb.getRawMany<JobSkillRequirement>();
    return rows.map((r) => ({
      ...r,
      skillId: Number(r.skillId),
      minProficiency: r.minProficiency == null ? null : Number(r.minProficiency),
    }));
  }

  /** Job with its company, any status; null when it does not exist. */
  findWithCompany(id: string): Promise<JobPosting | null> {
    return this.jobs.findOne({ where: { id }, relations: { company: true } });
  }

  /** Title and company of any job (used to show invitations to students). */
  async findPublicSummary(id: string): Promise<{ id: string; title: string; companyName: string; status: string } | null> {
    const job = await this.jobs.findOne({ where: { id }, relations: { company: true } });
    return job ? { id: job.id, title: job.title, companyName: job.company?.name ?? '', status: job.status } : null;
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
    const rows: { jobId: string; total: string; fresh: string }[] = await this.jobs.manager.query(
      `SELECT job_id AS jobId, COUNT(*) AS total, CAST(SUM(status = 'SUBMITTED') AS UNSIGNED) AS fresh
         FROM applications WHERE job_id IN (?) AND status <> 'WITHDRAWN' GROUP BY job_id`,
      [jobIds],
    );
    return new Map(rows.map((r) => [r.jobId, { applicationCount: Number(r.total), newApplicationCount: Number(r.fresh) }]));
  }

  private checkSalary(dto: JobDto) {
    if (!isSalaryRangeValid(dto.salaryMin, dto.salaryMax)) throw new UnprocessableEntityException('salaryMin must be <= salaryMax');
  }
}

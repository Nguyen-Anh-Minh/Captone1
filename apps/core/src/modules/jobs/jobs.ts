import {
  Body, Controller, Delete, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param,
  ParseUUIDPipe, Post, Put, Query, UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { createHash } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { Bookmark, Company, JobPosting, JobSkill, RoleCode } from '../../entities';

export class JobSkillDto {
  @IsInt() skillId: number;
  @IsIn(['REQUIRED', 'PREFERRED']) requirement: 'REQUIRED' | 'PREFERRED';
  @IsOptional() @IsInt() @Min(1) @Max(5) minProficiency?: number;
}
export class JobDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @IsIn(['INTERNSHIP', 'FRESHER', 'PART_TIME']) jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';
  @IsString() @IsNotEmpty() field: string;
  @IsString() @IsNotEmpty() location: string;
  @IsOptional() @IsBoolean() isRemote?: boolean;
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @IsString() @IsNotEmpty() description: string;
  @IsString() @IsNotEmpty() requirements: string;
  @IsOptional() @IsString() benefits?: string;
  @IsOptional() @IsInt() @Min(0) experienceMonths?: number;
  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => JobSkillDto) skills: JobSkillDto[];
}
export class CompanyDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsOptional() @IsString() industry?: string;
  @IsOptional() @IsString() sizeRange?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() description?: string;
}
export class JobQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() field?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsIn(['INTERNSHIP', 'FRESHER', 'PART_TIME']) jobType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) size = 20;
}

/** Changes whenever JD text or skills change -> invalidates cached OKF results (Design §3.4). */
export function contentHash(dto: JobDto) {
  const skills = [...dto.skills].sort((a, b) => a.skillId - b.skillId).map((s) => `${s.skillId}:${s.requirement}`);
  return createHash('sha256').update(JSON.stringify([dto.title, dto.description, dto.requirements, dto.experienceMonths ?? 0, skills])).digest('hex');
}

@Injectable()
export class JobsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(JobPosting) private readonly jobs: Repository<JobPosting>,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(Bookmark) private readonly bookmarks: Repository<Bookmark>,
  ) {}

  /**
   * ST-08: published jobs only. Keyword search uses the MySQL FULLTEXT ngram index
   * ft_jobs_text (ADR-03); OpenSearch can replace it later without changing the API.
   */
  async search(q: JobQuery) {
    const qb = this.jobs.createQueryBuilder('j').innerJoinAndSelect('j.company', 'c')
      .where(`j.status = 'PUBLISHED'`).andWhere('(j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))');
    if (q.q) qb.andWhere('MATCH (j.title, j.description, j.requirements) AGAINST (:q IN BOOLEAN MODE)', { q: q.q });
    if (q.field) qb.andWhere('j.field = :field', { field: q.field });
    if (q.location) qb.andWhere('j.location LIKE :loc', { loc: `%${q.location}%` });
    if (q.jobType) qb.andWhere('j.job_type = :t', { t: q.jobType });
    const [items, total] = await qb.orderBy('j.published_at', 'DESC').skip((q.page - 1) * q.size).take(q.size).getManyAndCount();
    return { items, total, page: q.page, size: q.size };
  }

  async detail(id: string) {
    const job = await this.jobs.findOne({ where: { id, status: 'PUBLISHED' }, relations: { company: true, skills: { skill: true } } });
    if (!job) throw new NotFoundException();
    return job;
  }

  myCompany(userId: string) { return this.companies.findOneByOrFail({ ownerUserId: userId }); }

  async updateCompany(userId: string, dto: CompanyDto) {
    const c = await this.myCompany(userId);
    await this.companies.update(c.id, dto);
    return this.myCompany(userId);
  }

  async myJobs(userId: string) {
    const c = await this.myCompany(userId);
    return this.jobs.find({ where: { companyId: c.id }, relations: { skills: { skill: true } }, order: { createdAt: 'DESC' } });
  }

  /** HR-03: new postings wait for Admin moderation (AD-04). */
  async create(userId: string, dto: JobDto) {
    const c = await this.myCompany(userId);
    this.checkSalary(dto);
    const { skills, ...fields } = dto;
    return this.jobs.save(this.jobs.create({
      ...fields, companyId: c.id, isRemote: dto.isRemote ?? false, status: 'PENDING', contentHash: contentHash(dto),
      skills: skills.map((s) => ({ skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })),
    }));
  }

  /** HR-04: an edit of a published job publishes job.updated (re-embed, re-index, cache invalidation). */
  async update(userId: string, id: string, dto: JobDto) {
    const job = await this.ownedJob(userId, id);
    this.checkSalary(dto);
    const hash = contentHash(dto);
    const { skills, ...fields } = dto;
    await this.ds.transaction(async (em) => {
      await em.getRepository(JobPosting).update(id, { ...fields, contentHash: hash });
      await em.getRepository(JobSkill).delete({ jobId: id });
      await em.getRepository(JobSkill).insert(skills.map((s) => ({ jobId: id, skillId: s.skillId, requirement: s.requirement, minProficiency: s.minProficiency ?? null })));
      if (job.status === 'PUBLISHED' && hash !== job.contentHash) await enqueueEvent(em, 'job.updated', { jobId: id, contentHash: hash });
    });
    return this.jobs.findOne({ where: { id }, relations: { skills: { skill: true } } });
  }

  async close(userId: string, id: string) {
    const job = await this.ownedJob(userId, id);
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

  private async ownedJob(userId: string, id: string) {
    const c = await this.myCompany(userId);
    const job = await this.jobs.findOneBy({ id });
    if (!job) throw new NotFoundException();
    if (job.companyId !== c.id) throw new ForbiddenException();
    return job;
  }

  private checkSalary(dto: JobDto) {
    if (dto.salaryMin != null && dto.salaryMax != null && dto.salaryMin > dto.salaryMax) {
      throw new UnprocessableEntityException('salaryMin must be <= salaryMax');
    }
  }
}

@Controller()
export class JobsController {
  constructor(private readonly svc: JobsService) {}

  @Public() @Get('jobs') search(@Query() q: JobQuery) { return this.svc.search(q); }
  @Public() @Get('jobs/:id') detail(@Param('id', ParseUUIDPipe) id: string) { return this.svc.detail(id); }

  @Roles(RoleCode.STUDENT) @Get('students/me/bookmarks') saved(@CurrentUser() u: AuthUser) { return this.svc.savedJobs(u.id); }
  @Roles(RoleCode.STUDENT) @Post('jobs/:id/bookmark') @HttpCode(204)
  addBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, true); }
  @Roles(RoleCode.STUDENT) @Delete('jobs/:id/bookmark') @HttpCode(204)
  removeBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, false); }

  @Roles(RoleCode.BUSINESS) @Get('companies/me') company(@CurrentUser() u: AuthUser) { return this.svc.myCompany(u.id); }
  @Roles(RoleCode.BUSINESS) @Put('companies/me') updateCompany(@CurrentUser() u: AuthUser, @Body() dto: CompanyDto) { return this.svc.updateCompany(u.id, dto); }
  @Roles(RoleCode.BUSINESS) @Get('companies/me/jobs') myJobs(@CurrentUser() u: AuthUser) { return this.svc.myJobs(u.id); }
  @Roles(RoleCode.BUSINESS) @Post('companies/me/jobs') create(@CurrentUser() u: AuthUser, @Body() dto: JobDto) { return this.svc.create(u.id, dto); }
  @Roles(RoleCode.BUSINESS) @Put('companies/me/jobs/:id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobDto) { return this.svc.update(u.id, id, dto); }
  @Roles(RoleCode.BUSINESS) @Post('companies/me/jobs/:id/close') @HttpCode(204)
  close(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.close(u.id, id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([JobPosting, JobSkill, Company, Bookmark])],
  controllers: [JobsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}

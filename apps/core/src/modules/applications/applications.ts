import {
  Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Query, UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import {
  Application, ApplicationStatus, ApplicationStatusHistory, Company, CvVersion, JobPosting, MatchResult, RoleCode,
} from '../../entities';
import { NotificationsModule, NotificationsService } from '../notifications/notifications';
import { canHrMove, STUDENT_WITHDRAWABLE } from './status-machine';

export class ApplyDto {
  @IsUUID() jobId: string;
  @IsUUID() cvVersionId: string;
  @IsOptional() @IsString() @MaxLength(4000) coverLetter?: string;
}
export class ChangeStatusDto {
  @IsIn(['UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED']) toStatus: ApplicationStatus;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
export class CandidateQuery {
  @IsOptional() @IsIn(['matchScore', 'appliedAt']) sort?: 'matchScore' | 'appliedAt';
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100) minScore?: number;
  @IsOptional() @IsString() status?: string;
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly ds: DataSource,
    private readonly notifications: NotificationsService,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    @InjectRepository(ApplicationStatusHistory) private readonly history: Repository<ApplicationStatusHistory>,
  ) {}

  /** ST-15: one application per job, with an owned and parsed CV version. */
  async apply(studentId: string, dto: ApplyDto) {
    const job = await this.ds.getRepository(JobPosting).findOne({ where: { id: dto.jobId }, relations: { company: true } });
    if (!job) throw new NotFoundException('Job not found');
    if (job.status !== 'PUBLISHED' || (job.expiresAt && job.expiresAt < new Date())) {
      throw new UnprocessableEntityException('Job is not accepting applications');
    }
    const cv = await this.ds.getRepository(CvVersion).findOne({ where: { id: dto.cvVersionId }, relations: { cv: true } });
    if (!cv || cv.cv.studentId !== studentId) throw new ForbiddenException('CV version not owned');
    if (await this.apps.exist({ where: { studentId, jobId: dto.jobId } })) throw new ConflictException('Already applied');

    // Snapshot of the latest successful OKF result, for HR sorting (HR-06). Null if not computed yet.
    const match = await this.ds.getRepository(MatchResult).findOne({
      where: { cvVersionId: dto.cvVersionId, jobId: dto.jobId, status: 'SUCCESS' }, order: { computedAt: 'DESC' },
    });

    const app = await this.ds.transaction(async (em) => {
      const a = await em.getRepository(Application).save(em.getRepository(Application).create({
        studentId, jobId: dto.jobId, cvVersionId: dto.cvVersionId, coverLetter: dto.coverLetter ?? null,
        status: 'SUBMITTED', matchScore: match?.displayScore ?? null,
      }));
      await em.getRepository(ApplicationStatusHistory).insert({ applicationId: a.id, fromStatus: null, toStatus: 'SUBMITTED', changedBy: studentId });
      return a;
    });
    await this.notifications.notify({
      userId: job.company.ownerUserId, type: 'NEW_APPLICATION', title: 'New application',
      body: `A new candidate applied for "${job.title}".`, link: `/company/jobs/${job.id}/candidates`,
    });
    return app;
  }

  /** ST-16 */
  async mine(studentId: string) {
    const items = await this.apps.find({ where: { studentId }, relations: { job: { company: true } }, order: { appliedAt: 'DESC' } });
    const hist = items.length
      ? await this.history.createQueryBuilder('h').where('h.application_id IN (:...ids)', { ids: items.map((i) => i.id) }).orderBy('h.changed_at').getMany()
      : [];
    return items.map((a) => ({ ...a, history: hist.filter((h) => h.applicationId === a.id) }));
  }

  async withdraw(studentId: string, id: string) {
    const a = await this.apps.findOneBy({ id });
    if (!a) throw new NotFoundException();
    if (a.studentId !== studentId) throw new ForbiddenException();
    if (!STUDENT_WITHDRAWABLE.includes(a.status)) throw new UnprocessableEntityException('Cannot withdraw at this stage');
    await this.move(a, 'WITHDRAWN', studentId, null);
  }

  /** HR-05 / HR-06: only applicants of the company's own jobs; AI score is advisory, never auto-rejects. */
  async candidates(hrUserId: string, jobId: string, q: CandidateQuery) {
    await this.ownJob(hrUserId, jobId);
    const qb = this.apps.createQueryBuilder('a')
      .innerJoin('users', 'u', 'u.id = a.student_id')
      .addSelect(['u.full_name AS `fullName`', 'u.email AS `email`'])
      .where('a.job_id = :jobId', { jobId })
      .andWhere(`a.status <> 'WITHDRAWN'`);
    if (q.minScore != null) qb.andWhere('a.match_score >= :m', { m: q.minScore });
    if (q.status) qb.andWhere('a.status = :s', { s: q.status });
    const sortColumn = q.sort === 'appliedAt' ? 'a.applied_at' : 'a.match_score';
    qb.orderBy(`${sortColumn} IS NULL`, 'ASC').addOrderBy(sortColumn, 'DESC'); // MySQL has no NULLS LAST
    const { entities, raw } = await qb.getRawAndEntities();
    return entities.map((a, i) => ({ ...a, fullName: raw[i].fullName, email: raw[i].email, scoreLabel: 'AI recommendation' }));
  }

  /** HR-08 */
  async changeStatus(hrUserId: string, id: string, dto: ChangeStatusDto) {
    const a = await this.apps.findOneBy({ id });
    if (!a) throw new NotFoundException();
    await this.ownJob(hrUserId, a.jobId);
    if (!canHrMove(a.status, dto.toStatus)) throw new UnprocessableEntityException(`Cannot move ${a.status} -> ${dto.toStatus}`);
    await this.move(a, dto.toStatus, hrUserId, dto.note ?? null);
    return this.apps.findOneBy({ id });
  }

  private async move(a: Application, to: ApplicationStatus, actor: string, note: string | null) {
    await this.ds.transaction(async (em) => {
      // Optimistic guard against concurrent updates.
      const r = await em.getRepository(Application).update({ id: a.id, status: a.status }, { status: to });
      if (!r.affected) throw new ConflictException('Application was changed by someone else');
      await em.getRepository(ApplicationStatusHistory).insert({ applicationId: a.id, fromStatus: a.status, toStatus: to, changedBy: actor, note });
      await enqueueEvent(em, 'application.status_changed', { applicationId: a.id, from: a.status, to });
    });
  }

  private async ownJob(hrUserId: string, jobId: string) {
    const company = await this.ds.getRepository(Company).findOneBy({ ownerUserId: hrUserId });
    const job = await this.ds.getRepository(JobPosting).findOneBy({ id: jobId });
    if (!job) throw new NotFoundException();
    if (!company || job.companyId !== company.id) throw new ForbiddenException();
  }
}

@Controller()
export class ApplicationsController {
  constructor(private readonly svc: ApplicationsService) {}

  @Roles(RoleCode.STUDENT) @Post('applications') apply(@CurrentUser() u: AuthUser, @Body() dto: ApplyDto) { return this.svc.apply(u.id, dto); }
  @Roles(RoleCode.STUDENT) @Get('applications/me') mine(@CurrentUser() u: AuthUser) { return this.svc.mine(u.id); }
  @Roles(RoleCode.STUDENT) @Post('applications/:id/withdraw') @HttpCode(204)
  withdraw(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.withdraw(u.id, id); }

  @Roles(RoleCode.BUSINESS) @Get('companies/me/jobs/:jobId/applications')
  candidates(@CurrentUser() u: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string, @Query() q: CandidateQuery) {
    return this.svc.candidates(u.id, jobId, q);
  }
  @Roles(RoleCode.BUSINESS) @Patch('applications/:id/status')
  changeStatus(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStatusDto) {
    return this.svc.changeStatus(u.id, id, dto);
  }
}

@Module({
  imports: [
    NotificationsModule,
    TypeOrmModule.forFeature([Application, ApplicationStatusHistory, JobPosting, CvVersion, Company, MatchResult]),
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}

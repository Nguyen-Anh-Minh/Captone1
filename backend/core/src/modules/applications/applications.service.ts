import {
  ConflictException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { CvsService } from '../cvs/cvs.service';
import { ACTIVE_INTERVIEW_STATUSES, Interview } from '../interviews/entities/interview.entity';
import { isJobOpen } from '../jobs/domain/job-rules';
import { JobsService } from '../jobs/jobs.service';
import { MatchService } from '../match/match.service';
import { NotificationsService } from '../notifications/notifications.service';
import { GapAnswersService } from '../profile/gap-answers.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';
import { allowedHrTransitions, canHrMove, canWithdraw, cancelsInterviews, FINAL_APPLICATION_STATUSES } from './domain/status-machine';
import { ApplyDto } from './dto/apply.dto';
import { CandidateQuery } from './dto/candidate-query.dto';
import { ChangeStatusDto } from './dto/change-status.dto';
import { ApplicationStatusHistory } from './entities/application-status-history.entity';
import { Application, ApplicationStatus } from './entities/application.entity';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly ds: DataSource,
    private readonly jobs: JobsService,
    private readonly cvs: CvsService,
    private readonly match: MatchService,
    private readonly notifications: NotificationsService,
    private readonly users: UsersService,
    private readonly profiles: ProfileService,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    @InjectRepository(ApplicationStatusHistory) private readonly history: Repository<ApplicationStatusHistory>,
    private readonly gaps: GapAnswersService,
  ) {}

  /**
   * Retention (S6): CV versions an employer may still need — used by an application that is not final yet, or
   * whose last change is more recent than `since`. Those files are kept even if the student deleted the CV.
   */
  async cvVersionsStillNeeded(versionIds: string[], since: Date): Promise<Set<string>> {
    if (!versionIds.length) return new Set();
    const rows = await this.apps.createQueryBuilder('a')
      .select('a.cvVersionId', 'cvVersionId')
      .where('a.cvVersionId IN (:...ids)', { ids: versionIds })
      .andWhere('(a.status NOT IN (:...final) OR a.updatedAt >= :since)', { final: FINAL_APPLICATION_STATUSES, since })
      .getRawMany<{ cvVersionId: string }>();
    return new Set(rows.map((r) => r.cvVersionId));
  }

  /** ST-15: one application per job, with an owned CV version. */
  /** Applicants of one job for the AI ranking (HR, own job only; withdrawn ones are hidden): CV version they applied with. */
  async rankingPool(hrUserId: string, jobId: string) {
    await this.jobs.findOwned(hrUserId, jobId);
    const rows: { id: string; studentId: string; cvVersionId: string; status: ApplicationStatus; appliedAt: Date; fullName: string | null; email: string | null }[] =
      await this.ds.query(
        `SELECT a.id, a.student_id AS studentId, a.cv_version_id AS cvVersionId, a.status, a.applied_at AS appliedAt,
                u.full_name AS fullName, u.email
           FROM applications a JOIN users u ON u.id = a.student_id
          WHERE a.job_id = ? AND a.status <> 'WITHDRAWN' ORDER BY a.applied_at ASC`, [jobId]);
    return rows.map((r) => ({ ...r, allowedTransitions: allowedHrTransitions(r.status) }));
  }

  /**
   * s49: an application created without a stored match result (demo data, or the student never opened the match)
   * keeps match_score NULL, so the HR dashboard and ATS show "0" / "Chưa có điểm AI" while the AI ranking shows a
   * score. Fill only the missing ones with the ranking's score (same OKF result on the CV they applied with). A score
   * already stored at apply time is never overwritten, and updated_at is kept (retention and "mới cập nhật" use it).
   */
  async fillMissingMatchScores(jobId: string, scores: { applicationId: string; score: number }[]): Promise<number> {
    let filled = 0;
    for (const { applicationId, score } of scores) {
      if (!Number.isInteger(score) || score < 0 || score > 100) continue;
      const res: { affectedRows?: number } = await this.ds.query(
        'UPDATE applications SET match_score = ?, updated_at = updated_at WHERE id = ? AND job_id = ? AND match_score IS NULL',
        [score, applicationId, jobId]);
      filled += Number(res?.affectedRows ?? 0);
    }
    return filled;
  }

  /** Every active HR account of the job's company (company_members, 0038); the owner at least. */
  async hrRecipients(jobId: string): Promise<string[]> {
    const rows: { id: string; owner: string }[] = await this.ds.query(
      `SELECT u.id, c.owner_user_id AS owner FROM job_postings j JOIN companies c ON c.id = j.company_id
         LEFT JOIN company_members m ON m.company_id = c.id
         LEFT JOIN users u ON u.id = m.user_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
        WHERE j.id = ?`, [jobId]);
    const ids = rows.map((r) => r.id).filter((id): id is string => !!id);
    return ids.length ? ids : rows.slice(0, 1).map((r) => r.owner).filter(Boolean);
  }

  /** Students who already applied to a job (talent search shows them as "đã ứng tuyển"). */
  async applicantIds(jobId: string): Promise<Set<string>> {
    const rows: { s: string }[] = await this.ds.query('SELECT student_id AS s FROM applications WHERE job_id = ?', [jobId]);
    return new Set(rows.map((r) => r.s));
  }

  async apply(studentId: string, dto: ApplyDto) {
    const job = await this.jobs.findWithCompany(dto.jobId);
    if (!job) throw new NotFoundException('Job not found');
    if (!isJobOpen(job)) throw new UnprocessableEntityException('Job is not accepting applications');
    // Migration 0040: a real posting from a public dataset has no employer on SCIP; candidates apply at the source.
    if (job.origin === 'DATASET') throw new UnprocessableEntityException('Tin này lấy từ dữ liệu tuyển dụng công khai; hãy ứng tuyển tại nguồn gốc của tin.');
      const cv = await this.cvs.findVersionWithOwner(dto.cvVersionId, true);
    if (!cv || cv.studentId !== studentId) throw new ForbiddenException('CV version not owned');
    if (await this.apps.exist({ where: { studentId, jobId: dto.jobId } })) throw new ConflictException('Already applied');

    // Snapshot of the latest successful OKF result, for HR sorting (HR-06). Null if not computed yet.
    const matchScore = await this.match.latestScore(dto.cvVersionId, dto.jobId);

    const app = await this.ds.transaction(async (em) => {
      const a = await em.getRepository(Application).save(em.getRepository(Application).create({
        studentId, jobId: dto.jobId, cvVersionId: dto.cvVersionId, coverLetter: dto.coverLetter ?? null,
        status: 'SUBMITTED', matchScore,
      }));
      await em.getRepository(ApplicationStatusHistory).insert({ applicationId: a.id, fromStatus: null, toStatus: 'SUBMITTED', changedBy: studentId });
      return a;
    });
    await this.notifications.notifyMany(await this.hrRecipients(job.id), {
      type: 'NEW_APPLICATION', title: 'Có hồ sơ ứng tuyển mới',
      body: `Một ứng viên vừa ứng tuyển vào "${job.title}".`, link: `/employer/applicants?jobId=${job.id}`,
      dedupeKey: `new-app:${app.id}`,
    });
    await this.notifications.notify({
      userId: studentId, type: 'APPLICATION_SUBMITTED', title: 'Đã nộp đơn ứng tuyển',
      body: `Đơn ứng tuyển "${job.title}" tại ${job.company?.name ?? 'doanh nghiệp'} đã được gửi. Bạn sẽ nhận thông báo khi nhà tuyển dụng phản hồi.`,
      link: '/applications', dedupeKey: `app-submitted:${app.id}`,
    });
    return app;
  }

  /** ST-16 */
  async mine(studentId: string) {
    const items = await this.apps.find({ where: { studentId }, relations: { job: { company: true } }, order: { appliedAt: 'DESC' } });
    const hist = items.length
      ? await this.history.createQueryBuilder('h').where('h.application_id IN (:...ids)', { ids: items.map((i) => i.id) }).orderBy('h.changed_at').getMany()
      : [];
    return items.map((a) => ({ ...a, canWithdraw: canWithdraw(a.status), history: hist.filter((h) => h.applicationId === a.id) }));
  }

  async withdraw(studentId: string, id: string) {
    const a = await this.apps.findOneBy({ id });
    if (!a) throw new NotFoundException();
    if (a.studentId !== studentId) throw new ForbiddenException();
    if (!canWithdraw(a.status)) throw new UnprocessableEntityException('Cannot withdraw at this stage');
    await this.move(a, 'WITHDRAWN', studentId, null);
  }

  findWithJob(id: string): Promise<Application | null> {
    return this.apps.findOne({ where: { id }, relations: { job: true } });
  }

  /** An application to one of the employer's own jobs (withdrawn ones are hidden from HR): 404 / 403. */
  async findForHr(hrUserId: string, id: string): Promise<Application> {
    const a = await this.apps.findOne({ where: { id }, relations: { job: true } });
    if (!a || a.status === 'WITHDRAWN') throw new NotFoundException();
    await this.jobs.findOwned(hrUserId, a.jobId);
    return a;
  }

  /** Figma "Chi tiết ứng viên": candidate, profile + skills, CV link (5 min), history and allowed moves. */
  async candidateDetail(hrUserId: string, id: string) {
    const a = await this.findForHr(hrUserId, id);
    const [user, profile, cv, history, gapAnswers] = await Promise.all([
      this.users.findById(a.studentId),
      this.profiles.get(a.studentId).catch(() => null),
      this.cvs.findVersionWithOwner(a.cvVersionId),
      this.history.find({ where: { applicationId: a.id }, order: { changedAt: 'ASC' } }),
      // The student's own answers to missing / to-verify requirements: shown as "tự khai", never a score input.
      this.gaps.list(a.studentId).catch(() => []),
    ]);
    return {
      ...a,
      candidate: { id: a.studentId, fullName: user?.fullName ?? null, email: user?.email ?? null, phone: user?.phone ?? null },
      profile: profile && { headline: profile.headline, field: profile.field, location: profile.location, summary: profile.summary, skills: profile.skills },
      cv: cv && {
        versionId: cv.version.id, name: cv.version.cv.name, versionNo: cv.version.versionNo, parseStatus: cv.version.parseStatus,
        downloadUrl: await this.cvs.downloadUrlFor(cv.version, { userId: hrUserId, role: 'BUSINESS' }, 'APPLICATION_REVIEW', a.id),
      },
      history,
      gapAnswers,
      allowedTransitions: allowedHrTransitions(a.status),
      scoreLabel: 'AI recommendation',
    };
  }

  /** HR-05 / HR-06: only applicants of the company's own jobs; AI score is advisory, never auto-rejects. */
  async candidates(hrUserId: string, jobId: string, q: CandidateQuery) {
    await this.jobs.findOwned(hrUserId, jobId);
    const qb = this.apps.createQueryBuilder('a')
      .innerJoin('users', 'u', 'u.id = a.student_id') // read-only projection of the candidate's name and email
      .addSelect(['u.full_name AS `fullName`', 'u.email AS `email`'])
      .where('a.job_id = :jobId', { jobId })
      .andWhere(`a.status <> 'WITHDRAWN'`);
    if (q.minScore != null) qb.andWhere('a.match_score >= :m', { m: q.minScore });
    if (q.status) qb.andWhere('a.status = :s', { s: q.status });
    const sortColumn = q.sort === 'appliedAt' ? 'a.applied_at' : 'a.match_score';
    qb.orderBy(`${sortColumn} IS NULL`, 'ASC').addOrderBy(sortColumn, 'DESC'); // MySQL has no NULLS LAST
    const { entities, raw } = await qb.getRawAndEntities();
    return entities.map((a, i) => ({
      ...a, fullName: raw[i].fullName, email: raw[i].email, scoreLabel: 'AI recommendation', allowedTransitions: allowedHrTransitions(a.status),
    }));
  }

  /** HR-08 */
  async changeStatus(hrUserId: string, id: string, dto: ChangeStatusDto) {
    const a = await this.findForHr(hrUserId, id);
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
      // A withdrawn / rejected / accepted application has no upcoming interview any more (HR-09.3).
      if (cancelsInterviews(to)) {
        await em.getRepository(Interview).update(
          { applicationId: a.id, status: In([...ACTIVE_INTERVIEW_STATUSES]) },
          { status: 'CANCELLED', cancelReason: `Application ${to}` },
        );
      }
      await enqueueEvent(em, 'application.status_changed', { applicationId: a.id, from: a.status, to });
    });
  }
}

import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { ApplicationsService } from '../applications/applications.service';
import { canScheduleInterview } from '../applications/domain/status-machine';
import { Application } from '../applications/entities/application.entity';
import { CompaniesService } from '../companies/companies.service';
import { NotificationsService } from '../notifications/notifications.service';
import { canCancel, canComplete, canReschedule, isFutureSlot } from './domain/interview-rules';
import { CancelInterviewDto, InterviewQuery, RescheduleInterviewDto, ScheduleInterviewDto } from './dto/interview.dto';
import { ACTIVE_INTERVIEW_STATUSES, Interview } from './entities/interview.entity';

const DEFAULT_DURATION_MIN = 30;
const formatSlot = (d: Date) => d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });

/** HR-09.1 / HR-09.3: employers schedule, move, cancel and complete interviews; students see theirs. */
@Injectable()
export class InterviewsService {
  constructor(
    private readonly applications: ApplicationsService,
    private readonly companies: CompaniesService,
    private readonly notifications: NotificationsService,
    @InjectRepository(Interview) private readonly interviews: Repository<Interview>,
  ) {}

  /** An UNDER_REVIEW application is first moved to INTERVIEW through the status machine. */
  async schedule(hrUserId: string, applicationId: string, dto: ScheduleInterviewDto): Promise<Interview> {
    const app = await this.applications.findForHr(hrUserId, applicationId);
    if (!isFutureSlot(dto.scheduledAt)) throw new UnprocessableEntityException('Interview time must be in the future');
    if (app.status !== 'UNDER_REVIEW' && !canScheduleInterview(app.status)) {
      throw new UnprocessableEntityException(`Cannot schedule an interview for an application in ${app.status}`);
    }
    if (await this.interviews.exist({ where: { applicationId, status: In([...ACTIVE_INTERVIEW_STATUSES]) } })) {
      throw new ConflictException('Application already has an upcoming interview; reschedule it instead');
    }
    if (app.status === 'UNDER_REVIEW') await this.applications.changeStatus(hrUserId, applicationId, { toStatus: 'INTERVIEW' });

    const saved = await this.interviews.save(this.interviews.create({
      applicationId, createdBy: hrUserId, scheduledAt: dto.scheduledAt, durationMin: dto.durationMin ?? DEFAULT_DURATION_MIN,
      mode: dto.mode, locationOrLink: dto.locationOrLink, note: dto.note ?? null, status: 'SCHEDULED',
    }));
    await this.notifyStudent(app, saved, 'scheduled',
      `Interview for "${app.job.title}" on ${formatSlot(saved.scheduledAt)} (${saved.mode === 'ONLINE' ? 'online' : 'onsite'}).`);
    return saved;
  }

  async reschedule(hrUserId: string, id: string, dto: RescheduleInterviewDto): Promise<Interview> {
    const { interview, app } = await this.findOwned(hrUserId, id);
    if (!canReschedule(interview.status)) throw new UnprocessableEntityException(`Cannot reschedule a ${interview.status} interview`);
    if (!isFutureSlot(dto.scheduledAt)) throw new UnprocessableEntityException('Interview time must be in the future');
    const patch: QueryDeepPartialEntity<Interview> = { scheduledAt: dto.scheduledAt, status: 'RESCHEDULED', reminderSentAt: null };
    if (dto.durationMin != null) patch.durationMin = dto.durationMin;
    if (dto.mode) patch.mode = dto.mode;
    if (dto.locationOrLink) patch.locationOrLink = dto.locationOrLink;
    if (dto.note !== undefined) patch.note = dto.note;
    await this.interviews.update(id, patch);
    const updated = await this.interviews.findOneByOrFail({ id });
    await this.notifyStudent(app, updated, `rescheduled:${updated.updatedAt.getTime()}`,
      `Your interview for "${app.job.title}" was moved to ${formatSlot(updated.scheduledAt)}.`);
    return updated;
  }

  async cancel(hrUserId: string, id: string, dto: CancelInterviewDto): Promise<void> {
    const { interview, app } = await this.findOwned(hrUserId, id);
    if (!canCancel(interview.status)) throw new UnprocessableEntityException(`Cannot cancel a ${interview.status} interview`);
    await this.interviews.update(id, { status: 'CANCELLED', cancelReason: dto.reason ?? null });
    await this.notifyStudent(app, interview, 'cancelled',
      `Your interview for "${app.job.title}" on ${formatSlot(interview.scheduledAt)} was cancelled.${dto.reason ? ` Reason: ${dto.reason}` : ''}`);
  }

  async complete(hrUserId: string, id: string): Promise<Interview> {
    const { interview } = await this.findOwned(hrUserId, id);
    if (!canComplete(interview)) throw new UnprocessableEntityException('Only a started, active interview can be marked done');
    await this.interviews.update(id, { status: 'DONE' });
    return this.interviews.findOneByOrFail({ id });
  }

  /** Employer calendar: interviews of the company's jobs, earliest first, with the candidate's name. */
  async listForCompany(hrUserId: string, q: InterviewQuery) {
    const company = await this.companies.findMine(hrUserId);
    const qb = this.interviews.createQueryBuilder('i')
      .innerJoinAndSelect('i.application', 'a').innerJoinAndSelect('a.job', 'j')
      .innerJoin('users', 'u', 'u.id = a.student_id') // read-only projection of the candidate's name
      .addSelect('u.full_name AS `candidateName`')
      .where('j.company_id = :cid', { cid: company.id });
    if (q.applicationId) qb.andWhere('i.application_id = :aid', { aid: q.applicationId });
    if (q.from) qb.andWhere('i.scheduled_at >= :from', { from: q.from });
    if (q.to) qb.andWhere('i.scheduled_at < :to', { to: q.to });
    const { entities, raw } = await qb.orderBy('i.scheduled_at', 'ASC').getRawAndEntities();
    return entities.map((i, idx) => ({ ...i, candidateName: raw[idx].candidateName as string }));
  }

  /** Student "Lịch phỏng vấn": own interviews, upcoming first. */
  async listForStudent(studentId: string) {
    const items = await this.interviews.createQueryBuilder('i')
      .innerJoinAndSelect('i.application', 'a').innerJoinAndSelect('a.job', 'j').innerJoinAndSelect('j.company', 'c')
      .where('a.student_id = :sid', { sid: studentId })
      .orderBy('i.scheduled_at', 'DESC').getMany();
    return items.map((i) => ({
      id: i.id, scheduledAt: i.scheduledAt, durationMin: i.durationMin, mode: i.mode, locationOrLink: i.locationOrLink,
      note: i.note, status: i.status, cancelReason: i.cancelReason,
      application: { id: i.application.id, status: i.application.status },
      job: { id: i.application.job.id, title: i.application.job.title },
      company: { id: i.application.job.company.id, name: i.application.job.company.name, logoUrl: i.application.job.company.logoUrl },
    }));
  }

  private async findOwned(hrUserId: string, id: string): Promise<{ interview: Interview; app: Application }> {
    const interview = await this.interviews.findOneBy({ id });
    if (!interview) throw new NotFoundException();
    const app = await this.applications.findForHr(hrUserId, interview.applicationId);
    return { interview, app };
  }

  private notifyStudent(app: Application, interview: Interview, event: string, body: string) {
    return this.notifications.notify({
      userId: app.studentId, type: 'INTERVIEW', title: 'Interview update', body,
      link: '/student/interviews', dedupeKey: `interview:${interview.id}:${event}`,
    });
  }
}

import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ApplicationsService } from '../applications/applications.service';
import { Application } from '../applications/entities/application.entity';
import { CompaniesService } from '../companies/companies.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ScheduleInterviewDto } from './dto/interview.dto';
import { Interview } from './entities/interview.entity';
import { InterviewsService } from './interviews.service';

const HOUR = 3_600_000;
const app = (status: Application['status']) =>
  ({ id: 'a1', studentId: 's1', jobId: 'j1', status, job: { title: 'Intern React' } }) as unknown as Application;
const scheduleDto = (over: Partial<ScheduleInterviewDto> = {}): ScheduleInterviewDto => ({
  scheduledAt: new Date(Date.now() + 24 * HOUR), mode: 'ONLINE', locationOrLink: 'https://meet.example.com/abc', ...over,
});

describe('InterviewsService', () => {
  let applications: jest.Mocked<Pick<ApplicationsService, 'findForHr' | 'changeStatus'>>;
  let notifications: jest.Mocked<Pick<NotificationsService, 'notify'>>;
  let repo: { exist: jest.Mock; save: jest.Mock; create: jest.Mock; findOneBy: jest.Mock; findOneByOrFail: jest.Mock; update: jest.Mock };
  let service: InterviewsService;

  beforeEach(() => {
    applications = { findForHr: jest.fn().mockResolvedValue(app('INTERVIEW')), changeStatus: jest.fn() };
    notifications = { notify: jest.fn() };
    repo = {
      exist: jest.fn().mockResolvedValue(false), create: jest.fn((i) => i), save: jest.fn(async (i) => ({ ...i, id: 'i1' })),
      findOneBy: jest.fn(), findOneByOrFail: jest.fn(), update: jest.fn(),
    };
    service = new InterviewsService(
      applications as unknown as ApplicationsService,
      {} as CompaniesService,
      notifications as unknown as NotificationsService,
      repo as unknown as Repository<Interview>,
    );
  });

  describe('schedule', () => {
    it('creates SCHEDULED (default 30 min) and notifies the student', async () => {
      const i = await service.schedule('hr1', 'a1', scheduleDto());
      expect(i).toMatchObject({ id: 'i1', applicationId: 'a1', createdBy: 'hr1', status: 'SCHEDULED', durationMin: 30 });
      expect(applications.changeStatus).not.toHaveBeenCalled();
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({
        userId: 's1', type: 'INTERVIEW', link: '/student/interviews', dedupeKey: 'interview:i1:scheduled',
      }));
    });

    it('moves an UNDER_REVIEW application to INTERVIEW through the status machine first', async () => {
      applications.findForHr.mockResolvedValue(app('UNDER_REVIEW'));
      await service.schedule('hr1', 'a1', scheduleDto());
      expect(applications.changeStatus).toHaveBeenCalledWith('hr1', 'a1', { toStatus: 'INTERVIEW' });
    });

    it('422 for a past slot or an application in another stage', async () => {
      await expect(service.schedule('hr1', 'a1', scheduleDto({ scheduledAt: new Date(Date.now() - HOUR) })))
        .rejects.toBeInstanceOf(UnprocessableEntityException);
      applications.findForHr.mockResolvedValue(app('SUBMITTED'));
      await expect(service.schedule('hr1', 'a1', scheduleDto())).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('409 when the application already has an upcoming interview', async () => {
      repo.exist.mockResolvedValue(true);
      await expect(service.schedule('hr1', 'a1', scheduleDto())).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('reschedule / cancel / complete', () => {
    const active = { id: 'i1', applicationId: 'a1', status: 'SCHEDULED', scheduledAt: new Date(Date.now() + HOUR) } as Interview;

    it('404 for an unknown interview', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(service.cancel('hr1', 'i1', {})).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reschedule sets RESCHEDULED, clears the reminder and notifies', async () => {
      repo.findOneBy.mockResolvedValue(active);
      const at = new Date(Date.now() + 48 * HOUR);
      repo.findOneByOrFail.mockResolvedValue({ ...active, scheduledAt: at, status: 'RESCHEDULED', updatedAt: new Date(1) });
      await service.reschedule('hr1', 'i1', { scheduledAt: at, durationMin: 45 });
      expect(repo.update).toHaveBeenCalledWith('i1', { scheduledAt: at, status: 'RESCHEDULED', reminderSentAt: null, durationMin: 45 });
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ dedupeKey: 'interview:i1:rescheduled:1' }));
    });

    it('cancel only an active interview', async () => {
      repo.findOneBy.mockResolvedValueOnce(active).mockResolvedValueOnce({ ...active, status: 'DONE' });
      await service.cancel('hr1', 'i1', { reason: 'Position filled' });
      expect(repo.update).toHaveBeenCalledWith('i1', { status: 'CANCELLED', cancelReason: 'Position filled' });
      await expect(service.cancel('hr1', 'i1', {})).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('complete is refused before the interview starts', async () => {
      repo.findOneBy.mockResolvedValue(active);
      await expect(service.complete('hr1', 'i1')).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });
});

import { MessagingService } from '../../../infrastructure/messaging/messaging.service';
import { ApplicationsService } from '../../applications/applications.service';
import { Application } from '../../applications/entities/application.entity';
import { CvsService } from '../../cvs/cvs.service';
import { CvVersion } from '../../cvs/entities/cv.entity';
import { NotificationsService } from '../notifications.service';
import { NotificationEventsConsumer } from './notification-events.consumer';

describe('NotificationEventsConsumer', () => {
  let notifications: jest.Mocked<Pick<NotificationsService, 'notify' | 'notifyMany'>>;
  let cvs: jest.Mocked<Pick<CvsService, 'findVersionWithOwner' | 'syncParsedProfile'>>;
  let applications: jest.Mocked<Pick<ApplicationsService, 'findWithJob' | 'hrRecipients'>>;
  let consumer: NotificationEventsConsumer;

  beforeEach(() => {
    notifications = { notify: jest.fn(), notifyMany: jest.fn() };
    cvs = { findVersionWithOwner: jest.fn(), syncParsedProfile: jest.fn() };
    applications = { findWithJob: jest.fn(), hrRecipients: jest.fn().mockResolvedValue(['hr1']) };
    consumer = new NotificationEventsConsumer(
      {} as MessagingService,
      notifications as unknown as NotificationsService,
      cvs as unknown as CvsService,
      applications as unknown as ApplicationsService,
    );
  });

  it('cv.parsed notifies the CV owner with a dedupe key per version and status', async () => {
    const version = { id: 'v1', cvId: 'cv1', versionNo: 2, cv: { name: 'My CV' } } as CvVersion;
    cvs.findVersionWithOwner.mockResolvedValue({ version, studentId: 's1' });
    await consumer.onCvParsed({ cvVersionId: 'v1', status: 'PARSED' });
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({
      userId: 's1', type: 'CV_PARSED', body: '"My CV" phiên bản 2 đã sẵn sàng.', dedupeKey: 'cv-parsed:v1:PARSED',
    }));
    expect(cvs.syncParsedProfile).toHaveBeenCalledWith('v1');
  });

  it('cv.parsed FAILED asks the student to upload again', async () => {
    cvs.findVersionWithOwner.mockResolvedValue({ version: { id: 'v1', cvId: 'cv1', cv: {} } as CvVersion, studentId: 's1' });
    await consumer.onCvParsed({ cvVersionId: 'v1', status: 'FAILED' });
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ title: 'Phân tích CV không thành công' }));
  });

  it('ignores events for records that no longer exist', async () => {
    cvs.findVersionWithOwner.mockResolvedValue(null);
    applications.findWithJob.mockResolvedValue(null);
    await consumer.onCvParsed({ cvVersionId: 'gone', status: 'PARSED' });
    await consumer.onApplicationStatusChanged({ eventId: 'e1', applicationId: 'gone', to: 'ACCEPTED' });
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('application.status_changed notifies the student with a message for that status', async () => {
    applications.findWithJob.mockResolvedValue({ id: 'a1', studentId: 's1', job: { title: 'Intern' } } as Application);
    await consumer.onApplicationStatusChanged({ eventId: 'e1', applicationId: 'a1', to: 'INTERVIEW' });
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({
      userId: 's1', title: 'Bạn được mời phỏng vấn', dedupeKey: 'app:a1:INTERVIEW:e1',
    }));
    await consumer.onApplicationStatusChanged({ eventId: 'e2', applicationId: 'a1', to: 'ACCEPTED' });
    expect(notifications.notify).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Chúc mừng! Bạn đã được nhận' }));
  });

  it('a withdrawal notifies the company HR, not the candidate', async () => {
    applications.findWithJob.mockResolvedValue({ id: 'a1', studentId: 's1', jobId: 'j1', job: { title: 'Intern' } } as Application);
    await consumer.onApplicationStatusChanged({ eventId: 'e3', applicationId: 'a1', to: 'WITHDRAWN' });
    expect(applications.hrRecipients).toHaveBeenCalledWith('j1');
    expect(notifications.notifyMany).toHaveBeenCalledWith(['hr1'], expect.objectContaining({ type: 'APPLICATION_WITHDRAWN' }));
    expect(notifications.notify).not.toHaveBeenCalled();
  });
});

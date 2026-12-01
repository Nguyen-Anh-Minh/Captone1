import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { MessagingService } from '../../../infrastructure/messaging/messaging.service';
import { ApplicationsService } from '../../applications/applications.service';
import { CvsService } from '../../cvs/cvs.service';
import { NotificationsService } from '../notifications.service';

export interface CvParsedEvent { cvVersionId: string; status: 'PARSED' | 'FAILED'; }
export interface ApplicationStatusChangedEvent { eventId: string; applicationId: string; to: string; }

/** Event-driven notifications (ST-18): turns RabbitMQ events into user notifications. */
/** Candidate-facing labels of application statuses (same wording as the web). */
const APPLICATION_STATUS_VI: Record<string, string> = {
  SUBMITTED: 'Đã nộp', UNDER_REVIEW: 'Đang xử lý', INTERVIEW: 'Mời phỏng vấn', ACCEPTED: 'Đã nhận', REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã rút',
};

@Injectable()
export class NotificationEventsConsumer implements OnApplicationBootstrap {
  constructor(
    private readonly messaging: MessagingService,
    private readonly notifications: NotificationsService,
    private readonly cvs: CvsService,
    private readonly applications: ApplicationsService,
  ) {}

  onApplicationBootstrap() {
    const subscribe = async () => {
      await this.messaging.subscribe('core.cv-parsed', 'cv.parsed', (e) => this.onCvParsed(e as CvParsedEvent));
      await this.messaging.subscribe('core.application-status', 'application.status_changed',
        (e) => this.onApplicationStatusChanged(e as ApplicationStatusChangedEvent));
    };
    // Retry until RabbitMQ is reachable; the app keeps serving meanwhile.
    const attempt = () => subscribe().catch(() => setTimeout(attempt, 5000));
    attempt();
  }

  async onCvParsed(e: CvParsedEvent) {
    const found = await this.cvs.findVersionWithOwner(e.cvVersionId);
    if (!found) return;
    const v = found.version;
    const parsed = e.status === 'PARSED';
    if (parsed) await this.cvs.syncParsedProfile(e.cvVersionId);
    await this.notifications.notify({
      userId: found.studentId, type: 'CV_PARSED',
      title: parsed ? 'CV của bạn đã được phân tích' : 'Phân tích CV không thành công',
      body: parsed ? `"${v.cv.name}" phiên bản ${v.versionNo} đã sẵn sàng.` : 'Hãy kiểm tra lại file và tải lên lần nữa.',
      link: '/student/cv', dedupeKey: `cv-parsed:${v.id}:${e.status}`,
    });
  }

  async onApplicationStatusChanged(e: ApplicationStatusChangedEvent) {
    const a = await this.applications.findWithJob(e.applicationId);
    if (!a) return;
    await this.notifications.notify({
      userId: a.studentId, type: 'APPLICATION_STATUS', title: 'Đơn ứng tuyển có cập nhật',
      body: `Đơn ứng tuyển "${a.job.title}" chuyển sang: ${APPLICATION_STATUS_VI[e.to] ?? e.to}.`, link: '/applications',
      dedupeKey: `app:${a.id}:${e.to}:${e.eventId}`,
    });
  }
}

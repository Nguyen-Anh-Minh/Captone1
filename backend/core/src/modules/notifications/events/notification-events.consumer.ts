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

/** What the candidate reads for each new status of an application (title, body). */
export function applicationStatusMessage(to: string, job: string): { title: string; body: string } {
  switch (to) {
    case 'UNDER_REVIEW': return { title: 'Nhà tuyển dụng đang xem hồ sơ', body: `Hồ sơ ứng tuyển "${job}" đang được xem xét.` };
    case 'INTERVIEW': return { title: 'Bạn được mời phỏng vấn', body: `Nhà tuyển dụng mời bạn phỏng vấn cho "${job}". Xem lịch trong Đơn ứng tuyển.` };
    case 'ACCEPTED': return { title: 'Chúc mừng! Bạn đã được nhận', body: `Nhà tuyển dụng đã đồng ý nhận bạn cho vị trí "${job}".` };
    case 'REJECTED': return { title: 'Kết quả ứng tuyển', body: `Rất tiếc, hồ sơ "${job}" chưa phù hợp lần này. Hãy xem gợi ý việc làm khác.` };
    default: return { title: 'Đơn ứng tuyển có cập nhật', body: `Đơn ứng tuyển "${job}" chuyển sang: ${APPLICATION_STATUS_VI[to] ?? to}.` };
  }
}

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
    if (e.to === 'WITHDRAWN') {
      // The candidate withdrew: tell the company's HR, not the candidate (they did it themselves).
      await this.notifications.notifyMany(await this.applications.hrRecipients(a.jobId), {
        type: 'APPLICATION_WITHDRAWN', title: 'Ứng viên đã rút đơn',
        body: `Một ứng viên đã rút đơn ứng tuyển "${a.job.title}".`, link: `/employer/applicants?jobId=${a.jobId}`,
        dedupeKey: `app:${a.id}:WITHDRAWN:${e.eventId}`,
      });
      return;
    }
    const msg = applicationStatusMessage(e.to, a.job.title);
    await this.notifications.notify({
      userId: a.studentId, type: 'APPLICATION_STATUS', ...msg, link: '/applications',
      dedupeKey: `app:${a.id}:${e.to}:${e.eventId}`,
    });
  }
}

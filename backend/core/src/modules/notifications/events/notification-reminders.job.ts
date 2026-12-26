import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { ApplicationsService } from '../../applications/applications.service';
import { NotificationsService } from '../notifications.service';

const VN_DATE: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' };
const VN_TIME: Intl.DateTimeFormatOptions = { ...VN_DATE, hour: '2-digit', minute: '2-digit' };
const day = (d: Date) => new Date(d).toISOString().slice(0, 10);
export const vnDate = (d: Date) => new Date(d).toLocaleDateString('vi-VN', VN_DATE);
/** expires_at is 00:00 (Vietnam) of the day AFTER the last day to apply: people are told the last day itself. */
export const vnLastDay = (expiresAt: Date) => vnDate(new Date(new Date(expiresAt).getTime() - 1));
export const vnDateTime = (d: Date) => new Date(d).toLocaleString('vi-VN', VN_TIME);

interface JobRow { id: string; title: string; expiresAt: Date }
interface SavedRow extends JobRow { studentId: string }
interface InterviewRow { id: string; scheduledAt: Date; studentId: string; jobId: string; title: string }

/**
 * Time-based notifications (nothing else would tell people): every 30 minutes, and once shortly after start-up.
 * - HR: a job closes within 3 days / a job has just expired.
 * - Candidate: a saved job they have not applied to closes within 2 days.
 * - Candidate + HR: an interview starts within 24 hours (interviews.reminder_sent_at marks it sent once).
 * Each notice has a dedupe key, so a re-run (or a second Core instance) never repeats it.
 */
@Injectable()
export class NotificationRemindersJob implements OnApplicationBootstrap {
  private readonly log = new Logger(NotificationRemindersJob.name);

  constructor(
    private readonly ds: DataSource,
    private readonly notifications: NotificationsService,
    private readonly applications: ApplicationsService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    setTimeout(() => void this.tick(), 60_000).unref();
  }

  @Cron('*/30 * * * *')
  async tick() {
    try {
      await this.run();
    } catch (e) {
      this.log.warn(`Reminder run failed, retried in 30 minutes: ${(e as Error).message}`);
    }
  }

  async run() {
    const expiring: JobRow[] = await this.ds.query(
      `SELECT j.id, j.title, j.expires_at AS expiresAt FROM job_postings j
        WHERE j.status = 'PUBLISHED' AND j.origin = 'PLATFORM'
          AND j.expires_at > UTC_TIMESTAMP(3) AND j.expires_at <= UTC_TIMESTAMP(3) + INTERVAL 3 DAY`);
    for (const j of expiring) {
      await this.notifications.notifyMany(await this.applications.hrRecipients(j.id), {
        type: 'JOB_EXPIRING', title: 'Tin tuyển dụng sắp hết hạn',
        body: `"${j.title}" sẽ hết hạn nhận hồ sơ vào ${vnLastDay(j.expiresAt)}. Gia hạn nếu bạn vẫn cần tuyển.`,
        link: '/employer/jobs', dedupeKey: `job-expiring:${j.id}:${day(j.expiresAt)}`,
      });
    }

    const expired: JobRow[] = await this.ds.query(
      `SELECT j.id, j.title, j.expires_at AS expiresAt FROM job_postings j
        WHERE j.status = 'PUBLISHED' AND j.origin = 'PLATFORM'
          AND j.expires_at <= UTC_TIMESTAMP(3) AND j.expires_at > UTC_TIMESTAMP(3) - INTERVAL 2 DAY`);
    for (const j of expired) {
      await this.notifications.notifyMany(await this.applications.hrRecipients(j.id), {
        type: 'JOB_EXPIRED', title: 'Tin tuyển dụng đã hết hạn',
        body: `"${j.title}" đã hết hạn ngày ${vnLastDay(j.expiresAt)} và không còn hiển thị với ứng viên.`,
        link: '/employer/jobs', dedupeKey: `job-expired:${j.id}:${day(j.expiresAt)}`,
      });
    }

    const saved: SavedRow[] = await this.ds.query(
      `SELECT b.student_id AS studentId, j.id, j.title, j.expires_at AS expiresAt
         FROM bookmarks b JOIN job_postings j ON j.id = b.job_id
         LEFT JOIN applications a ON a.job_id = j.id AND a.student_id = b.student_id
        WHERE a.id IS NULL AND j.status = 'PUBLISHED'
          AND j.expires_at > UTC_TIMESTAMP(3) AND j.expires_at <= UTC_TIMESTAMP(3) + INTERVAL 2 DAY`);
    for (const s of saved) {
      await this.notifications.notify({
        userId: s.studentId, type: 'SAVED_JOB_EXPIRING', title: 'Việc đã lưu sắp hết hạn',
        body: `"${s.title}" hết hạn nhận hồ sơ vào ${vnLastDay(s.expiresAt)}. Ứng tuyển ngay nếu bạn quan tâm.`,
        link: `/jobs/${s.id}`, dedupeKey: `saved-expiring:${s.studentId}:${s.id}:${day(s.expiresAt)}`,
      });
    }

    const interviews: InterviewRow[] = await this.ds.query(
      `SELECT i.id, i.scheduled_at AS scheduledAt, a.student_id AS studentId, a.job_id AS jobId, j.title
         FROM interviews i JOIN applications a ON a.id = i.application_id JOIN job_postings j ON j.id = a.job_id
        WHERE i.status IN ('SCHEDULED','RESCHEDULED') AND i.reminder_sent_at IS NULL
          AND i.scheduled_at > UTC_TIMESTAMP(3) AND i.scheduled_at <= UTC_TIMESTAMP(3) + INTERVAL 24 HOUR`);
    for (const i of interviews) {
      const at = vnDateTime(i.scheduledAt);
      const key = `interview-reminder:${i.id}:${new Date(i.scheduledAt).getTime()}`;
      await this.notifications.notify({
        userId: i.studentId, type: 'INTERVIEW_REMINDER', title: 'Nhắc lịch phỏng vấn',
        body: `Bạn có lịch phỏng vấn "${i.title}" lúc ${at}.`, link: '/applications', dedupeKey: key,
      });
      await this.notifications.notifyMany(await this.applications.hrRecipients(i.jobId), {
        type: 'INTERVIEW_REMINDER', title: 'Nhắc lịch phỏng vấn ứng viên',
        body: `Lịch phỏng vấn cho "${i.title}" lúc ${at}.`, link: '/employer/interviews', dedupeKey: key,
      });
      // updated_at kept: the reschedule notice's dedupe key is built from it.
      await this.ds.query('UPDATE interviews SET reminder_sent_at = UTC_TIMESTAMP(3), updated_at = updated_at WHERE id = ? AND reminder_sent_at IS NULL', [i.id]);
    }
    return { expiring: expiring.length, expired: expired.length, saved: saved.length, interviews: interviews.length };
  }
}

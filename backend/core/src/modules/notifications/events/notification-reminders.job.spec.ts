import { DataSource } from 'typeorm';
import { ApplicationsService } from '../../applications/applications.service';
import { NotificationsService } from '../notifications.service';
import { NotificationRemindersJob, vnLastDay } from './notification-reminders.job';

describe('NotificationRemindersJob', () => {
  const soon = new Date('2026-12-20T03:00:00Z');
  const make = (rows: unknown[][]) => {
    const query = jest.fn();
    for (const r of rows) query.mockResolvedValueOnce(r);
    query.mockResolvedValue([]);
    const notifications = { notify: jest.fn(), notifyMany: jest.fn() };
    const applications = { hrRecipients: jest.fn().mockResolvedValue(['hr1']) };
    const job = new NotificationRemindersJob({ query } as unknown as DataSource,
      notifications as unknown as NotificationsService, applications as unknown as ApplicationsService);
    return { job, query, notifications };
  };

  it('tells HR about expiring and expired jobs, with one dedupe key per job and deadline', async () => {
    const { job, notifications } = make([[{ id: 'j1', title: 'Intern', expiresAt: soon }], [{ id: 'j2', title: 'Old', expiresAt: soon }]]);
    const out = await job.run();
    expect(out).toMatchObject({ expiring: 1, expired: 1 });
    expect(notifications.notifyMany).toHaveBeenCalledWith(['hr1'], expect.objectContaining({ type: 'JOB_EXPIRING', dedupeKey: 'job-expiring:j1:2026-12-20' }));
    expect(notifications.notifyMany).toHaveBeenCalledWith(['hr1'], expect.objectContaining({ type: 'JOB_EXPIRED', dedupeKey: 'job-expired:j2:2026-12-20' }));
  });

  it('reminds a candidate of a saved job closing soon, and both sides of an interview within 24 h, once', async () => {
    const { job, notifications, query } = make([[], [], [{ studentId: 's1', id: 'j1', title: 'Intern', expiresAt: soon }],
      [{ id: 'i1', scheduledAt: soon, studentId: 's1', jobId: 'j1', title: 'Intern' }]]);
    await job.run();
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 's1', type: 'SAVED_JOB_EXPIRING' }));
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 's1', type: 'INTERVIEW_REMINDER' }));
    expect(notifications.notifyMany).toHaveBeenCalledWith(['hr1'], expect.objectContaining({ type: 'INTERVIEW_REMINDER' }));
    const last = query.mock.calls[query.mock.calls.length - 1];
    expect(last[0]).toContain('reminder_sent_at IS NULL');
    expect(last[0]).toContain('updated_at = updated_at');
  });
});

describe('vnLastDay', () => {
  it('names the last day to apply, not the midnight after it (deadline 27/12 is stored as 28/12 00:00 Vietnam)', () => {
    expect(vnLastDay(new Date('2026-12-27T17:00:00.000Z'))).toBe('27/12/2026');
  });
});

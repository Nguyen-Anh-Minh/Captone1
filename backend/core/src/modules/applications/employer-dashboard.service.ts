import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { allowedHrTransitions } from './domain/status-machine';
import { dailySeries, GOOD_FIT_SCORE, monotonicFunnel, periodStart, type DashboardPeriod } from './domain/hr-dashboard';
import { HrApplicationQuery } from './dto/hr-application-query.dto';
import type { ApplicationStatus } from './entities/application.entity';

const OPEN_JOB = `(j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3)))`;
const ACTIVE_INTERVIEW = `('SCHEDULED', 'RESCHEDULED')`;
const num = (v: unknown) => Number(v ?? 0);

interface CompanyRow { id: string; name: string; logoUrl: string | null; industry: string | null; verificationStatus: string }

/**
 * HR dashboard and the company-wide applicant list (ATS board). Read-only aggregates over the employer's own jobs;
 * withdrawn applications are never shown to HR (BUSINESS_RULES §5). The AI score is advisory only.
 */
@Injectable()
export class EmployerDashboardService {
  constructor(private readonly ds: DataSource) {}

  private async company(hrUserId: string): Promise<CompanyRow> {
    const [c]: CompanyRow[] = await this.ds.query(
      `SELECT id, name, logo_url AS logoUrl, industry, verification_status AS verificationStatus
         FROM companies WHERE id = (SELECT company_id FROM company_members WHERE user_id = ?)`, [hrUserId]);
    if (!c) throw new NotFoundException('Tài khoản chưa có hồ sơ công ty.');
    return c;
  }

  async dashboard(hrUserId: string, days: DashboardPeriod, now = new Date()) {
    const company = await this.company(hrUserId);
    const since = periodStart(days, now);
    const cid = company.id;
    const [jobRows, statusRows, periodRows, funnelRow, dayRows, interviews, recentJobs, topCandidates, activity, interviewCount] = await Promise.all([
      this.ds.query(
        `SELECT CAST(SUM(${OPEN_JOB}) AS UNSIGNED) AS open, CAST(SUM(j.status = 'PENDING') AS UNSIGNED) AS pending,
                COUNT(*) AS total FROM job_postings j WHERE j.company_id = ?`, [cid]),
      this.ds.query(
        `SELECT a.status AS status, COUNT(*) AS n FROM applications a JOIN job_postings j ON j.id = a.job_id
          WHERE j.company_id = ? AND a.status <> 'WITHDRAWN' GROUP BY a.status`, [cid]),
      this.ds.query(
        `SELECT COUNT(*) AS fresh, CAST(SUM(a.match_score >= ?) AS UNSIGNED) AS goodFit
           FROM applications a JOIN job_postings j ON j.id = a.job_id
          WHERE j.company_id = ? AND a.status <> 'WITHDRAWN' AND a.applied_at >= ?`, [GOOD_FIT_SCORE, cid, since]),
      // Funnel of the applications received in the period: a stage counts once reached (history or current status).
      this.ds.query(
        `SELECT COUNT(*) AS applied,
                CAST(SUM(a.status IN ('UNDER_REVIEW','INTERVIEW','ACCEPTED') OR EXISTS (SELECT 1 FROM application_status_history h
                  WHERE h.application_id = a.id AND h.to_status IN ('UNDER_REVIEW','INTERVIEW','ACCEPTED'))) AS UNSIGNED) AS reviewed,
                CAST(SUM(a.status = 'INTERVIEW' OR EXISTS (SELECT 1 FROM application_status_history h
                  WHERE h.application_id = a.id AND h.to_status = 'INTERVIEW')) AS UNSIGNED) AS interviewed,
                CAST(SUM(a.status = 'ACCEPTED') AS UNSIGNED) AS hired,
                CAST(SUM(a.status = 'REJECTED') AS UNSIGNED) AS rejected
           FROM applications a JOIN job_postings j ON j.id = a.job_id
          WHERE j.company_id = ? AND a.status <> 'WITHDRAWN' AND a.applied_at >= ?`, [cid, since]),
      this.ds.query(
        `SELECT DATE_FORMAT(a.applied_at, '%Y-%m-%d') AS day, COUNT(*) AS count
           FROM applications a JOIN job_postings j ON j.id = a.job_id
          WHERE j.company_id = ? AND a.status <> 'WITHDRAWN' AND a.applied_at >= ? GROUP BY day`, [cid, since]),
      this.ds.query(
        `SELECT i.id, i.scheduled_at AS scheduledAt, i.duration_min AS durationMin, i.mode, i.status,
                a.id AS applicationId, u.full_name AS candidateName, j.id AS jobId, j.title AS jobTitle
           FROM interviews i JOIN applications a ON a.id = i.application_id JOIN job_postings j ON j.id = a.job_id
           JOIN users u ON u.id = a.student_id
          WHERE j.company_id = ? AND i.status IN ${ACTIVE_INTERVIEW} AND i.scheduled_at >= UTC_TIMESTAMP(3)
          ORDER BY i.scheduled_at ASC LIMIT 5`, [cid]),
      this.ds.query(
        `SELECT j.id, j.title, j.field, j.status, j.published_at AS publishedAt, j.expires_at AS expiresAt, j.created_at AS createdAt,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status <> 'WITHDRAWN') AS applicationCount,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'SUBMITTED') AS newApplicationCount,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status <> 'WITHDRAWN' AND a.match_score >= ?) AS goodFitCount
           FROM job_postings j WHERE j.company_id = ? ORDER BY j.created_at DESC LIMIT 5`, [GOOD_FIT_SCORE, cid]),
      this.ds.query(
        `SELECT a.id, a.status, a.match_score AS matchScore, a.applied_at AS appliedAt, u.full_name AS fullName,
                j.id AS jobId, j.title AS jobTitle
           FROM applications a JOIN job_postings j ON j.id = a.job_id JOIN users u ON u.id = a.student_id
          WHERE j.company_id = ? AND a.status IN ('SUBMITTED','UNDER_REVIEW','INTERVIEW') AND a.match_score IS NOT NULL
          ORDER BY a.match_score DESC, a.applied_at DESC LIMIT 5`, [cid]),
      this.ds.query(
        `SELECT * FROM (
           SELECT 'APPLIED' AS kind, a.id AS applicationId, NULL AS toStatus, a.applied_at AS at, u.full_name AS candidateName, j.title AS jobTitle
             FROM applications a JOIN job_postings j ON j.id = a.job_id JOIN users u ON u.id = a.student_id
            WHERE j.company_id = ? AND a.status <> 'WITHDRAWN'
           UNION ALL
           SELECT 'STATUS' AS kind, a.id, h.to_status, h.changed_at, u.full_name, j.title
             FROM application_status_history h JOIN applications a ON a.id = h.application_id
             JOIN job_postings j ON j.id = a.job_id JOIN users u ON u.id = a.student_id
            WHERE j.company_id = ? AND h.to_status <> 'WITHDRAWN' AND h.from_status IS NOT NULL
         ) x ORDER BY x.at DESC LIMIT 10`, [cid, cid]),
      this.ds.query(
        `SELECT COUNT(*) AS n FROM interviews i JOIN applications a ON a.id = i.application_id JOIN job_postings j ON j.id = a.job_id
          WHERE j.company_id = ? AND i.status IN ${ACTIVE_INTERVIEW} AND i.scheduled_at >= UTC_TIMESTAMP(3)`, [cid]),
    ]);

    const byStatus = new Map<string, number>(statusRows.map((r: { status: string; n: string }) => [r.status, num(r.n)]));
    const totalApplications = [...byStatus.values()].reduce((a, b) => a + b, 0);
    const f = funnelRow[0] ?? {};
    return {
      company,
      period: { days, since: since.toISOString() },
      goodFitScore: GOOD_FIT_SCORE,
      kpis: {
        openJobs: num(jobRows[0]?.open), pendingJobs: num(jobRows[0]?.pending), totalJobs: num(jobRows[0]?.total),
        totalApplications,
        newApplications: num(periodRows[0]?.fresh),
        goodFitApplications: num(periodRows[0]?.goodFit),
        upcomingInterviews: num(interviewCount[0]?.n),
        hired: byStatus.get('ACCEPTED') ?? 0,
        awaitingReview: byStatus.get('SUBMITTED') ?? 0,
      },
      byStatus: Object.fromEntries(byStatus),
      funnel: monotonicFunnel({
        applied: num(f.applied), reviewed: num(f.reviewed), interviewed: num(f.interviewed), hired: num(f.hired), rejected: num(f.rejected),
      }),
      timeline: dailySeries(dayRows, days, now),
      upcomingInterviews: interviews,
      recentJobs: recentJobs.map((j: Record<string, unknown>) => ({
        ...j, applicationCount: num(j.applicationCount), newApplicationCount: num(j.newApplicationCount), goodFitCount: num(j.goodFitCount),
      })),
      topCandidates: topCandidates.map((c: Record<string, unknown>) => ({ ...c, matchScore: num(c.matchScore) })),
      activity,
      label: 'AI recommendation - decision support only',
    };
  }

  /** Company-wide applicants for the ATS board/table (BUSINESS_RULES §5: withdrawn ones are hidden). */
  async applications(hrUserId: string, q: HrApplicationQuery) {
    const company = await this.company(hrUserId);
    const size = q.size ?? 50;
    const page = q.page ?? 1;
    const where = ['j.company_id = ?', `a.status <> 'WITHDRAWN'`];
    const args: unknown[] = [company.id];
    if (q.jobId) { where.push('a.job_id = ?'); args.push(q.jobId); }
    if (q.status) { where.push('a.status = ?'); args.push(q.status); }
    if (q.q?.trim()) {
      where.push('(u.full_name LIKE ? OR u.email LIKE ? OR j.title LIKE ?)');
      const like = `%${q.q.trim().replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
      args.push(like, like, like);
    }
    const from = `FROM applications a JOIN job_postings j ON j.id = a.job_id JOIN users u ON u.id = a.student_id WHERE ${where.join(' AND ')}`;
    const order = q.sort === 'appliedAt'
      ? 'a.applied_at DESC'
      : 'a.match_score IS NULL ASC, a.match_score DESC, a.applied_at DESC';
    const [rows, [{ total }]] = await Promise.all([
      this.ds.query(
        `SELECT a.id, a.status, a.match_score AS matchScore, a.applied_at AS appliedAt, a.updated_at AS updatedAt,
                a.student_id AS studentId, u.full_name AS fullName, u.email, j.id AS jobId, j.title AS jobTitle, j.field AS jobField
           ${from} ORDER BY ${order} LIMIT ? OFFSET ?`, [...args, size, (page - 1) * size]),
      this.ds.query(`SELECT COUNT(*) AS total ${from}`, args),
    ]);
    return {
      items: rows.map((r: Record<string, unknown>) => ({
        ...r, matchScore: r.matchScore == null ? null : num(r.matchScore),
        allowedTransitions: allowedHrTransitions(r.status as ApplicationStatus),
        scoreLabel: 'AI recommendation',
      })),
      total: num(total), page, size,
    };
  }
}

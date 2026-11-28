import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoleCode } from '../users/entities/user.entity';
import type { AdminCompanyListQuery } from './dto/admin-companies.dto';

interface Actor { id: string; role: RoleCode }

/** Status shown to the Admin: suspension wins over the verification status; "info requested" applies to PENDING only. */
export type CompanyAdminStatus = 'PENDING' | 'INFO_REQUESTED' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

const iso = (v: unknown): string | null => (v ? new Date(v as string).toISOString() : null);

const STATUS_SQL = `CASE WHEN c.suspended_at IS NOT NULL THEN 'SUSPENDED'
  WHEN c.verification_status = 'PENDING' AND c.info_requested_at IS NOT NULL THEN 'INFO_REQUESTED'
  ELSE c.verification_status END`;

const ROW_SELECT = `c.id, c.name, c.industry, c.location, c.website, c.size_range AS sizeRange, c.logo_url AS logoUrl,
  c.verification_status AS verificationStatus, ${STATUS_SQL} AS adminStatus, c.verified_at AS verifiedAt,
  c.suspended_at AS suspendedAt, c.suspension_reason AS suspensionReason,
  c.info_requested_at AS infoRequestedAt, c.info_request_note AS infoRequestNote, c.created_at AS createdAt,
  u.id AS ownerId, u.email AS ownerEmail, u.full_name AS ownerName, u.status AS ownerStatus, u.deleted_at AS ownerDeletedAt,
  (SELECT COUNT(*) FROM job_postings j WHERE j.company_id = c.id) AS totalJobs,
  (SELECT COUNT(*) FROM job_postings j WHERE j.company_id = c.id AND j.status = 'PUBLISHED'
     AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))) AS openJobs,
  (SELECT COUNT(*) FROM job_postings j WHERE j.company_id = c.id AND j.status = 'PENDING') AS pendingJobs`;

function toRow(r: Record<string, unknown>) {
  return {
    id: String(r.id), name: String(r.name), industry: (r.industry as string) ?? null, location: (r.location as string) ?? null,
    website: (r.website as string) ?? null, sizeRange: (r.sizeRange as string) ?? null, logoUrl: (r.logoUrl as string) ?? null,
    verificationStatus: String(r.verificationStatus), status: String(r.adminStatus) as CompanyAdminStatus,
    verifiedAt: iso(r.verifiedAt), suspendedAt: iso(r.suspendedAt), suspensionReason: (r.suspensionReason as string) ?? null,
    infoRequestedAt: iso(r.infoRequestedAt), infoRequestNote: (r.infoRequestNote as string) ?? null, createdAt: iso(r.createdAt),
    owner: { id: String(r.ownerId), email: String(r.ownerEmail), fullName: String(r.ownerName), status: String(r.ownerStatus), deleted: !!r.ownerDeletedAt },
    totalJobs: Number(r.totalJobs), openJobs: Number(r.openJobs), pendingJobs: Number(r.pendingJobs),
  };
}

/**
 * Admin company management (MASTER PROMPT §22.5): list / detail, request more information, suspend and lift a
 * suspension. Approve / reject stay in ModerationService (unchanged rule, already audited). Every write locks the
 * company row and is audited in the same transaction.
 */
@Injectable()
export class AdminCompaniesService {
  constructor(private readonly ds: DataSource, private readonly audit: AuditService, private readonly notifications: NotificationsService) {}

  async list(q: AdminCompanyListQuery) {
    const where: string[] = ['1 = 1'];
    const params: unknown[] = [];
    if (q.status) { where.push(`${STATUS_SQL} = ?`); params.push(q.status); }
    if (q.q?.trim()) {
      const like = `%${q.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      where.push('(c.name LIKE ? OR u.email LIKE ?)'); params.push(like, like);
    }
    const order = q.sort === 'name' ? 'c.name ASC' : q.sort === 'openJobs' ? 'openJobs DESC' : q.status === 'PENDING' ? 'c.created_at ASC' : 'c.created_at DESC';
    const size = q.size ?? 20;
    const page = q.page ?? 1;
    const sql = `FROM companies c JOIN users u ON u.id = c.owner_user_id WHERE ${where.join(' AND ')}`;
    const [rows, [count], counts] = await Promise.all([
      this.ds.query(`SELECT ${ROW_SELECT} ${sql} ORDER BY ${order}, c.id LIMIT ? OFFSET ?`, [...params, size, (page - 1) * size]) as Promise<Record<string, unknown>[]>,
      this.ds.query(`SELECT COUNT(*) AS n ${sql}`, params) as Promise<{ n: string }[]>,
      this.ds.query(`SELECT ${STATUS_SQL} AS status, COUNT(*) AS n FROM companies c GROUP BY status`) as Promise<{ status: string; n: string }[]>,
    ]);
    return {
      items: rows.map(toRow), total: Number(count.n), page, size,
      counts: Object.fromEntries(counts.map((c) => [c.status, Number(c.n)])) as Record<CompanyAdminStatus, number>,
    };
  }

  async detail(id: string) {
    const [row] = await this.ds.query(`SELECT ${ROW_SELECT}, c.description FROM companies c JOIN users u ON u.id = c.owner_user_id WHERE c.id = ?`, [id]);
    if (!row) throw new NotFoundException('Không tìm thấy doanh nghiệp');
    const jobs: Record<string, unknown>[] = await this.ds.query(
      `SELECT j.id, j.title, j.status, j.created_at AS createdAt, j.expires_at AS expiresAt,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications
         FROM job_postings j WHERE j.company_id = ? ORDER BY j.created_at DESC LIMIT 50`, [id]);
    const history = await this.audit.search({ targetType: 'COMPANY', targetId: id, page: 1, size: 30 });
    const moderation: Record<string, unknown>[] = await this.ds.query(
      `SELECT m.action, m.reason, m.created_at AS createdAt, a.full_name AS adminName
         FROM moderation_records m LEFT JOIN users a ON a.id = m.admin_id
        WHERE m.target_type = 'COMPANY' AND m.target_id = ?
          AND m.created_at < COALESCE((SELECT MIN(created_at) FROM admin_audit_logs), UTC_TIMESTAMP(3) + INTERVAL 1 DAY)
        ORDER BY m.created_at DESC LIMIT 20`, [id]);
    return {
      ...toRow(row), description: (row.description as string) ?? null,
      jobs: jobs.map((j) => ({ id: String(j.id), title: String(j.title), status: String(j.status), createdAt: iso(j.createdAt), expiresAt: iso(j.expiresAt), applications: Number(j.applications) })),
      history: history.items,
      moderation: moderation.map((m) => ({ ...m, createdAt: iso(m.createdAt) })),
    };
  }

  private async lockCompany(em: EntityManager, id: string) {
    const [c] = await em.query(
      `SELECT id, name, owner_user_id AS ownerId, verification_status AS verificationStatus, suspended_at AS suspendedAt
         FROM companies WHERE id = ? FOR UPDATE`, [id]);
    if (!c) throw new NotFoundException('Không tìm thấy doanh nghiệp');
    return c as { id: string; name: string; ownerId: string; verificationStatus: string; suspendedAt: Date | null };
  }

  /** Pending company: ask for more information; HR sees the note until they save the company profile again. */
  async requestInfo(actor: Actor, id: string, note: string) {
    const company = await this.ds.transaction(async (em) => {
      const c = await this.lockCompany(em, id);
      if (c.verificationStatus !== 'PENDING') throw new ConflictException('Chỉ yêu cầu bổ sung với doanh nghiệp đang chờ duyệt.');
      await em.query('UPDATE companies SET info_requested_at = UTC_TIMESTAMP(3), info_request_note = ? WHERE id = ?', [note, id]);
      await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: 'COMPANY_REQUEST_INFO', targetType: 'COMPANY', targetId: id, summary: { reason: note } }, em);
      return c;
    });
    await this.notifications.notify({
      userId: company.ownerId, type: 'MODERATION', title: 'Cần bổ sung thông tin doanh nghiệp',
      body: `Quản trị viên yêu cầu bổ sung cho "${company.name}": ${note}`, link: '/employer/company',
    });
    return this.detail(id);
  }

  /**
   * Suspends the company: its PUBLISHED and PENDING jobs are closed (job.closed is published for open ones so search and
   * matching drop them) and their previous status is stored in the audit summary, which `unsuspend` uses to restore them.
   */
  async suspend(actor: Actor, id: string, reason: string) {
    const company = await this.ds.transaction(async (em) => {
      const c = await this.lockCompany(em, id);
      if (c.suspendedAt) throw new ConflictException('Doanh nghiệp đã bị tạm ngưng trước đó.');
      const jobs: { id: string; status: string }[] = await em.query(
        `SELECT id, status FROM job_postings WHERE company_id = ? AND status IN ('PUBLISHED','PENDING') FOR UPDATE`, [id]);
      if (jobs.length) {
        await em.query(`UPDATE job_postings SET status = 'CLOSED' WHERE id IN (${jobs.map(() => '?').join(',')})`, jobs.map((j) => j.id));
        for (const j of jobs.filter((x) => x.status === 'PUBLISHED')) await enqueueEvent(em, 'job.closed', { jobId: j.id });
      }
      await em.query('UPDATE companies SET suspended_at = UTC_TIMESTAMP(3), suspension_reason = ? WHERE id = ?', [reason, id]);
      await this.audit.record({
        actorId: actor.id, actorRole: actor.role, action: 'COMPANY_SUSPEND', targetType: 'COMPANY', targetId: id,
        summary: { reason, closedJobs: jobs.map((j) => ({ id: j.id, status: j.status })) },
      }, em);
      return { ...c, closed: jobs.length };
    });
    await this.notifications.notify({
      userId: company.ownerId, type: 'MODERATION', title: 'Doanh nghiệp bị tạm ngưng',
      body: `"${company.name}" bị tạm ngưng: ${reason}. ${company.closed} tin tuyển dụng đã tạm đóng.`, link: '/employer/company',
    });
    return this.detail(id);
  }

  /** Lifts the suspension and restores the jobs it closed (unless HR or an Admin changed them since, or they expired). */
  async unsuspend(actor: Actor, id: string) {
    const restored = await this.ds.transaction(async (em) => {
      const c = await this.lockCompany(em, id);
      if (!c.suspendedAt) throw new ConflictException('Doanh nghiệp không bị tạm ngưng.');
      const [last] = await em.query(
        `SELECT summary FROM admin_audit_logs WHERE target_type = 'COMPANY' AND target_id = ? AND action = 'COMPANY_SUSPEND' AND outcome = 'SUCCESS'
          ORDER BY created_at DESC, id DESC LIMIT 1`, [id]);
      const summary = typeof last?.summary === 'string' ? JSON.parse(last.summary) : last?.summary;
      const closed: { id: string; status: string }[] = Array.isArray(summary?.closedJobs) ? summary.closedJobs : [];
      let count = 0;
      for (const j of closed) {
        const [job] = await em.query(
          `SELECT status, content_hash AS contentHash, expires_at AS expiresAt FROM job_postings WHERE id = ? AND company_id = ? FOR UPDATE`, [j.id, id]);
        if (!job || job.status !== 'CLOSED') continue;
        if (j.status === 'PUBLISHED' && job.expiresAt && new Date(job.expiresAt) <= new Date()) continue;
        await em.query('UPDATE job_postings SET status = ? WHERE id = ?', [j.status, j.id]);
        if (j.status === 'PUBLISHED') await enqueueEvent(em, 'job.published', { jobId: j.id, contentHash: job.contentHash });
        count += 1;
      }
      await em.query('UPDATE companies SET suspended_at = NULL, suspension_reason = NULL WHERE id = ?', [id]);
      await this.audit.record({
        actorId: actor.id, actorRole: actor.role, action: 'COMPANY_UNSUSPEND', targetType: 'COMPANY', targetId: id,
        summary: { restoredJobs: count, closedBySuspension: closed.length },
      }, em);
      return { ownerId: c.ownerId, name: c.name, count };
    });
    await this.notifications.notify({
      userId: restored.ownerId, type: 'MODERATION', title: 'Doanh nghiệp được mở lại',
      body: `"${restored.name}" đã được mở lại; ${restored.count} tin tuyển dụng được khôi phục.`, link: '/employer/jobs',
    });
    return this.detail(id);
  }
}

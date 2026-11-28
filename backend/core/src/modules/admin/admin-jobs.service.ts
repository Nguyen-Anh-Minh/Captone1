import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';
import { ModerationRecord } from '../moderation/entities/moderation-record.entity';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoleCode } from '../users/entities/user.entity';
import { csvCell, EXPORT_MAX } from './admin-users.service';
import type { AdminJobListQuery } from './dto/admin-jobs.dto';

interface Actor { id: string; role: RoleCode }

/** Content checks shown to the Admin (MASTER PROMPT §22.6 "kiểm tra chất lượng nội dung"). Advisory: nothing is blocked. */
export type JobQualityFlag = 'NO_SKILLS' | 'NO_SALARY' | 'SHORT_DESCRIPTION' | 'SHORT_REQUIREMENTS' | 'NO_DEADLINE' | 'EXPIRED_OPEN' | 'DUPLICATE';

export const QUALITY_LABEL: Record<JobQualityFlag, string> = {
  NO_SKILLS: 'Chưa có kỹ năng yêu cầu', NO_SALARY: 'Chưa có mức lương', SHORT_DESCRIPTION: 'Mô tả quá ngắn (< 200 ký tự)',
  SHORT_REQUIREMENTS: 'Yêu cầu quá ngắn (< 50 ký tự)', NO_DEADLINE: 'Chưa có hạn ứng tuyển',
  EXPIRED_OPEN: 'Đã hết hạn nhưng vẫn đang tuyển', DUPLICATE: 'Trùng tiêu đề với tin khác cùng doanh nghiệp',
};

const SECTOR_SQL = 'COALESCE((SELECT fs.sector FROM job_field_sectors fs WHERE fs.field = j.field), j.field)';
const DUP_SQL = `(SELECT COUNT(*) FROM job_postings d WHERE d.company_id = j.company_id AND d.id <> j.id
  AND d.status IN ('PENDING','PUBLISHED') AND LOWER(TRIM(d.title)) = LOWER(TRIM(j.title)))`;

const ROW_SELECT = `j.id, j.title, j.status, j.field, ${SECTOR_SQL} AS sector, j.location, j.job_type AS jobType,
  j.salary_min AS salaryMin, j.salary_max AS salaryMax, j.created_at AS createdAt, j.updated_at AS updatedAt,
  j.published_at AS publishedAt, j.expires_at AS expiresAt, CHAR_LENGTH(j.description) AS descriptionLength,
  CHAR_LENGTH(j.requirements) AS requirementsLength,
  c.id AS companyId, c.name AS companyName, c.suspended_at AS companySuspendedAt,
  (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications,
  (SELECT COUNT(*) FROM job_skills s WHERE s.job_id = j.id) AS skills,
  ${DUP_SQL} AS duplicates`;

const iso = (v: unknown): string | null => (v ? new Date(v as string).toISOString() : null);

export function qualityFlags(r: {
  skills: number; salaryMin: number | null; salaryMax: number | null; descriptionLength: number; requirementsLength: number;
  expiresAt: string | null; status: string; duplicates: number;
}, now = new Date()): JobQualityFlag[] {
  const f: JobQualityFlag[] = [];
  if (!r.skills) f.push('NO_SKILLS');
  if (r.salaryMin == null && r.salaryMax == null) f.push('NO_SALARY');
  if (r.descriptionLength < 200) f.push('SHORT_DESCRIPTION');
  if (r.requirementsLength < 50) f.push('SHORT_REQUIREMENTS');
  if (!r.expiresAt) f.push('NO_DEADLINE');
  if (r.status === 'PUBLISHED' && r.expiresAt && new Date(r.expiresAt) <= now) f.push('EXPIRED_OPEN');
  if (r.duplicates > 0) f.push('DUPLICATE');
  return f;
}

function toRow(r: Record<string, unknown>) {
  const base = {
    id: String(r.id), title: String(r.title), status: String(r.status), field: String(r.field), sector: String(r.sector),
    location: String(r.location), jobType: String(r.jobType),
    salaryMin: r.salaryMin == null ? null : Number(r.salaryMin), salaryMax: r.salaryMax == null ? null : Number(r.salaryMax),
    createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt), publishedAt: iso(r.publishedAt), expiresAt: iso(r.expiresAt),
    company: { id: String(r.companyId), name: String(r.companyName), suspended: !!r.companySuspendedAt },
    applications: Number(r.applications), skills: Number(r.skills), duplicates: Number(r.duplicates),
  };
  return {
    ...base,
    quality: qualityFlags({ ...base, descriptionLength: Number(r.descriptionLength), requirementsLength: Number(r.requirementsLength) }),
  };
}

/**
 * Admin job management (MASTER PROMPT §22.6): every job (not only the moderation queue), filters, content checks,
 * duplicates, close / reopen with a reason, CSV. The Admin never edits the content written by HR; status changes carry
 * the `updatedAt` the Admin saw, so a job HR changed in the meantime is refused (409) instead of being acted on blindly.
 */
@Injectable()
export class AdminJobsService {
  constructor(
    private readonly ds: DataSource,
    private readonly audit: AuditService,
    private readonly moderation: ModerationService,
    private readonly notifications: NotificationsService,
  ) {}

  private where(q: AdminJobListQuery) {
    const parts = ['1 = 1'];
    const params: unknown[] = [];
    if (q.status === 'EXPIRED') parts.push(`j.status = 'PUBLISHED' AND j.expires_at <= UTC_TIMESTAMP(3)`);
    else if (q.status === 'OPEN') parts.push(`j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))`);
    else if (q.status) { parts.push('j.status = ?'); params.push(q.status); }
    if (q.q?.trim()) {
      const like = `%${q.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      parts.push('(j.title LIKE ? OR c.name LIKE ?)'); params.push(like, like);
    }
    if (q.companyId) { parts.push('j.company_id = ?'); params.push(q.companyId); }
    if (q.sector) { parts.push(`${SECTOR_SQL} = ?`); params.push(q.sector); }
    if (q.duplicates) parts.push(`${DUP_SQL} > 0`);
    return { sql: `FROM job_postings j JOIN companies c ON c.id = j.company_id WHERE ${parts.join(' AND ')}`, params };
  }

  async list(q: AdminJobListQuery) {
    const { sql, params } = this.where(q);
    const order = ({ title: 'j.title ASC', applications: 'applications DESC', publishedAt: 'j.published_at DESC' } as Record<string, string>)[q.sort ?? '']
      ?? 'j.created_at DESC';
    const size = q.size ?? 20;
    const page = q.page ?? 1;
    const [rows, [count], counts] = await Promise.all([
      this.ds.query(`SELECT ${ROW_SELECT} ${sql} ORDER BY ${order}, j.id LIMIT ? OFFSET ?`, [...params, size, (page - 1) * size]) as Promise<Record<string, unknown>[]>,
      this.ds.query(`SELECT COUNT(*) AS n ${sql}`, params) as Promise<{ n: string }[]>,
      this.ds.query(`SELECT j.status, COUNT(*) AS n FROM job_postings j GROUP BY j.status`) as Promise<{ status: string; n: string }[]>,
    ]);
    return {
      items: rows.map(toRow), total: Number(count.n), page, size,
      counts: Object.fromEntries(counts.map((c) => [c.status, Number(c.n)])),
    };
  }

  async detail(id: string) {
    const [row] = await this.ds.query(`SELECT ${ROW_SELECT}, j.description, j.requirements, j.benefits, j.experience_months AS experienceMonths
      FROM job_postings j JOIN companies c ON c.id = j.company_id WHERE j.id = ?`, [id]);
    if (!row) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    const skills: { name: string; requirement: string }[] = await this.ds.query(
      `SELECT s.canonical_name AS name, js.requirement FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = ? ORDER BY js.requirement, s.canonical_name`, [id]);
    const qualifications: { kind: string; name: string; requirement: string }[] = await this.ds.query(
      'SELECT kind, name, requirement FROM job_qualifications WHERE job_id = ? ORDER BY kind, name', [id]);
    const duplicates: Record<string, unknown>[] = await this.ds.query(
      `SELECT d.id, d.title, d.status, d.created_at AS createdAt FROM job_postings d JOIN job_postings j ON j.id = ?
        WHERE d.company_id = j.company_id AND d.id <> j.id AND d.status IN ('PENDING','PUBLISHED') AND LOWER(TRIM(d.title)) = LOWER(TRIM(j.title))`, [id]);
    const history = await this.audit.search({ targetType: 'JOB', targetId: id, page: 1, size: 30 });
    const moderation: Record<string, unknown>[] = await this.ds.query(
      `SELECT m.action, m.reason, m.created_at AS createdAt, a.full_name AS adminName
         FROM moderation_records m LEFT JOIN users a ON a.id = m.admin_id
        WHERE m.target_type = 'JOB' AND m.target_id = ?
          AND m.created_at < COALESCE((SELECT MIN(created_at) FROM admin_audit_logs), UTC_TIMESTAMP(3) + INTERVAL 1 DAY)
        ORDER BY m.created_at DESC LIMIT 20`, [id]);
    return {
      ...toRow(row),
      description: String(row.description), requirements: String(row.requirements), benefits: (row.benefits as string) ?? null,
      experienceMonths: row.experienceMonths == null ? null : Number(row.experienceMonths),
      skills, qualifications,
      duplicateJobs: duplicates.map((d) => ({ id: String(d.id), title: String(d.title), status: String(d.status), createdAt: iso(d.createdAt) })),
      history: history.items,
      moderation: moderation.map((m) => ({ ...m, createdAt: iso(m.createdAt) })),
    };
  }

  /** The Admin acts on the version they saw: HR edited the job since → 409 (MASTER PROMPT §22.6). */
  private assertVersion(current: Date | string, seen: string) {
    if (new Date(current).getTime() !== new Date(seen).getTime()) {
      throw new ConflictException('Tin vừa được nhà tuyển dụng cập nhật. Tải lại để xem nội dung mới nhất trước khi xử lý.');
    }
  }

  async approve(actor: Actor, id: string, seen: string) {
    const [job] = await this.ds.query('SELECT updated_at AS updatedAt FROM job_postings WHERE id = ?', [id]);
    if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    this.assertVersion(job.updatedAt, seen);
    await this.moderation.moderateJob(actor.id, id, { action: 'APPROVE' });
    return this.detail(id);
  }

  async reject(actor: Actor, id: string, seen: string, reason: string) {
    const [job] = await this.ds.query('SELECT updated_at AS updatedAt FROM job_postings WHERE id = ?', [id]);
    if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    this.assertVersion(job.updatedAt, seen);
    await this.moderation.moderateJob(actor.id, id, { action: 'REJECT', reason });
    return this.detail(id);
  }

  /** Hide a PUBLISHED or PENDING job (status CLOSED, moderation "HIDE"); HR is notified with the reason. */
  async close(actor: Actor, id: string, seen: string, reason: string) {
    const owner = await this.ds.transaction(async (em) => {
      const [job] = await em.query(
        `SELECT j.status, j.title, j.updated_at AS updatedAt, c.owner_user_id AS ownerId FROM job_postings j
           JOIN companies c ON c.id = j.company_id WHERE j.id = ? FOR UPDATE`, [id]);
      if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
      this.assertVersion(job.updatedAt, seen);
      if (!['PUBLISHED', 'PENDING'].includes(job.status)) throw new ConflictException('Chỉ đóng được tin đang tuyển hoặc chờ duyệt.');
      await em.query(`UPDATE job_postings SET status = 'CLOSED' WHERE id = ?`, [id]);
      if (job.status === 'PUBLISHED') await enqueueEvent(em, 'job.closed', { jobId: id });
      await em.getRepository(ModerationRecord).insert({ adminId: actor.id, targetType: 'JOB', targetId: id, action: 'HIDE', reason });
      await this.audit.record({
        actorId: actor.id, actorRole: actor.role, action: 'JOB_CLOSE', targetType: 'JOB', targetId: id,
        summary: { from: job.status, to: 'CLOSED', reason },
      }, em);
      return { ownerId: job.ownerId as string, title: job.title as string };
    });
    await this.notifications.notify({
      userId: owner.ownerId, type: 'MODERATION', title: 'Tin tuyển dụng bị quản trị viên đóng',
      body: `"${owner.title}" đã bị đóng: ${reason}`, link: '/employer/jobs',
    });
    return this.detail(id);
  }

  /**
   * Re-publishes a job an Admin closed (last moderation decision on it was HIDE), when it has not expired and its
   * company is not suspended. A job HR closed themselves is not reopened by an Admin.
   */
  async reopen(actor: Actor, id: string, seen: string) {
    await this.ds.transaction(async (em) => {
      const [job] = await em.query(
        `SELECT j.status, j.updated_at AS updatedAt, j.expires_at AS expiresAt, j.content_hash AS contentHash, c.suspended_at AS suspendedAt
           FROM job_postings j JOIN companies c ON c.id = j.company_id WHERE j.id = ? FOR UPDATE`, [id]);
      if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
      this.assertVersion(job.updatedAt, seen);
      if (job.status !== 'CLOSED') throw new ConflictException('Tin không ở trạng thái đã đóng.');
      if (job.suspendedAt) throw new ConflictException('Doanh nghiệp đang bị tạm ngưng; mở lại doanh nghiệp trước.');
      if (job.expiresAt && new Date(job.expiresAt) <= new Date()) throw new ConflictException('Tin đã hết hạn ứng tuyển.');
      const [last] = await em.query(
        `SELECT action FROM admin_audit_logs WHERE target_type = 'JOB' AND target_id = ? AND outcome = 'SUCCESS' AND action IN ('JOB_CLOSE','JOB_REOPEN')
          ORDER BY created_at DESC, id DESC LIMIT 1`, [id]);
      if (last?.action !== 'JOB_CLOSE') throw new ConflictException('Tin do nhà tuyển dụng tự đóng; quản trị viên không mở lại thay họ.');
      await em.query(`UPDATE job_postings SET status = 'PUBLISHED', published_at = COALESCE(published_at, UTC_TIMESTAMP(3)) WHERE id = ?`, [id]);
      await enqueueEvent(em, 'job.published', { jobId: id, contentHash: job.contentHash });
      await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: 'JOB_REOPEN', targetType: 'JOB', targetId: id, summary: { from: 'CLOSED', to: 'PUBLISHED' } }, em);
    });
    return this.detail(id);
  }

  async exportCsv(actor: Actor, q: AdminJobListQuery): Promise<string> {
    const { sql, params } = this.where(q);
    const rows: Record<string, unknown>[] = await this.ds.query(`SELECT ${ROW_SELECT} ${sql} ORDER BY j.created_at DESC, j.id LIMIT ?`, [...params, EXPORT_MAX]);
    const header = ['id', 'tieu_de', 'doanh_nghiep', 'trang_thai', 'nganh', 'dia_diem', 'luong_tu', 'luong_den', 'so_don', 'ngay_tao', 'han_ung_tuyen', 'canh_bao'];
    const lines = rows.map(toRow).map((j) => [j.id, j.title, j.company.name, j.status, j.sector, j.location, j.salaryMin, j.salaryMax,
      j.applications, j.createdAt, j.expiresAt, j.quality.map((f) => QUALITY_LABEL[f]).join('; ')].map(csvCell).join(','));
    await this.audit.record({
      actorId: actor.id, actorRole: actor.role, action: 'JOB_EXPORT', targetType: 'JOB',
      summary: { rows: rows.length, capped: rows.length === EXPORT_MAX },
    });
    return `﻿${[header.join(','), ...lines].join('\r\n')}\r\n`;
  }
}

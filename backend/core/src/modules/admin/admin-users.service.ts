import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AccountStateService } from '../auth/account-state.service';
import { AuthService } from '../auth/auth.service';
import { ModerationRecord } from '../moderation/entities/moderation-record.entity';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ROLE_IDS, RoleCode, roleFromId } from '../users/entities/user.entity';
import type { AdminUserListQuery, BulkUserAction, CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-users.dto';

export type AdminUserStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';

/** One row of the Admin user table: never the password hash, Google id or tokens. */
export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: RoleCode;
  roleId: number;
  status: AdminUserStatus;
  deleted: boolean;
  deletedAt: string | null;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  companyName: string | null;
}

interface Actor { id: string; role: RoleCode }

/** Hard caps (MASTER PROMPT §22.4): bulk actions and CSV export are bounded. */
export const BULK_MAX = 50;
export const EXPORT_MAX = 5000;

const SORTS: Record<string, string> = {
  createdAt: 'u.created_at', fullName: 'u.full_name', email: 'u.email', lastLoginAt: 'u.last_login_at',
};

const ROW_SELECT = `u.id, u.email, u.full_name AS fullName, u.phone, u.role_id AS roleId, u.status, u.deleted_at AS deletedAt,
  u.email_verified_at AS emailVerifiedAt, u.last_login_at AS lastLoginAt, u.created_at AS createdAt,
  (SELECT c.name FROM company_members m JOIN companies c ON c.id = m.company_id WHERE m.user_id = u.id LIMIT 1) AS companyName`;

const iso = (v: unknown): string | null => (v ? new Date(v as string).toISOString() : null);

function toRow(r: Record<string, unknown>): AdminUserRow {
  const roleId = Number(r.roleId);
  return {
    id: String(r.id), email: String(r.email), fullName: String(r.fullName), phone: (r.phone as string | null) ?? null,
    role: roleFromId(roleId), roleId, status: r.status as AdminUserStatus, deleted: !!r.deletedAt, deletedAt: iso(r.deletedAt),
    emailVerified: !!r.emailVerifiedAt, lastLoginAt: iso(r.lastLoginAt), createdAt: iso(r.createdAt) ?? '',
    companyName: (r.companyName as string | null) ?? null,
  };
}

/** CSV cell: quoted, and a leading = + - @ tab or CR is neutralised so spreadsheets do not run it (CSV injection). */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Admin account management (MASTER PROMPT §22.4). Every write:
 * - runs in one transaction that locks the target row (and, when the change can remove an Admin, every active Admin
 *   row), so two Admins acting at the same moment cannot both remove the last Admin;
 * - refuses actions on the acting Admin's own account that would lock them out;
 * - bumps users.row_version; edits carry the version they were made from (409 when someone saved in between);
 * - writes admin_audit_logs in the same transaction; refused attempts are audited as DENIED.
 */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly ds: DataSource,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly accounts: AccountStateService,
    private readonly moderation: ModerationService,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------------ read

  private where(q: AdminUserListQuery): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];
    if (q.status === 'DELETED') parts.push('u.deleted_at IS NOT NULL');
    else {
      parts.push('u.deleted_at IS NULL');
      if (q.status) { parts.push('u.status = ?'); params.push(q.status); }
    }
    if (q.q?.trim()) {
      parts.push('(u.email LIKE ? OR u.full_name LIKE ?)');
      const like = `%${q.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      params.push(like, like);
    }
    if (q.role) { parts.push('u.role_id = ?'); params.push(ROLE_IDS[q.role]); }
    if (q.createdFrom) { parts.push('u.created_at >= ?'); params.push(new Date(`${q.createdFrom}T00:00:00Z`)); }
    if (q.createdTo) { parts.push('u.created_at < ? + INTERVAL 1 DAY'); params.push(new Date(`${q.createdTo}T00:00:00Z`)); }
    return { sql: parts.join(' AND '), params };
  }

  async list(q: AdminUserListQuery) {
    const { sql, params } = this.where(q);
    const order = `${SORTS[q.sort ?? 'createdAt'] ?? SORTS.createdAt} ${q.order === 'asc' ? 'ASC' : 'DESC'}, u.id`;
    const size = q.size ?? 20;
    const page = q.page ?? 1;
    const [rows, [count]] = await Promise.all([
      this.ds.query(`SELECT ${ROW_SELECT} FROM users u WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size]) as Promise<Record<string, unknown>[]>,
      this.ds.query(`SELECT COUNT(*) AS n FROM users u WHERE ${sql}`, params) as Promise<{ n: string }[]>,
    ]);
    return { items: rows.map(toRow), total: Number(count.n), page, size };
  }

  async detail(id: string) {
    const [row] = await this.ds.query(`SELECT ${ROW_SELECT}, u.row_version AS version FROM users u WHERE u.id = ?`, [id]);
    if (!row) throw new NotFoundException('Không tìm thấy tài khoản');
    const [counts] = await this.ds.query(`SELECT
        (SELECT COUNT(*) FROM cvs WHERE student_id = ? AND deleted_at IS NULL) AS cvs,
        (SELECT COUNT(*) FROM applications WHERE student_id = ?) AS applications,
        (SELECT COUNT(*) FROM job_postings j JOIN company_members m ON m.company_id = j.company_id WHERE m.user_id = ?) AS jobs,
        (SELECT COUNT(*) FROM refresh_tokens WHERE user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(3)) AS activeSessions`,
    [id, id, id, id]);
    const history = await this.audit.search({ targetType: 'USER', targetId: id, page: 1, size: 20 });
    // Moderation decisions recorded before the audit log existed (migration 0033); later ones are in `history`.
    const moderation: Record<string, unknown>[] = await this.ds.query(
      `SELECT m.action, m.reason, m.created_at AS createdAt, a.full_name AS adminName
         FROM moderation_records m LEFT JOIN users a ON a.id = m.admin_id
        WHERE m.target_type = 'USER' AND m.target_id = ?
          AND m.created_at < COALESCE((SELECT MIN(created_at) FROM admin_audit_logs), UTC_TIMESTAMP(3) + INTERVAL 1 DAY)
        ORDER BY m.created_at DESC LIMIT 20`, [id]);
    return {
      ...toRow(row), version: Number(row.version),
      counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])),
      history: history.items,
      moderation: moderation.map((m) => ({ ...m, createdAt: iso(m.createdAt) })),
    };
  }

  async exportCsv(actor: Actor, q: AdminUserListQuery): Promise<string> {
    const { sql, params } = this.where(q);
    const rows: Record<string, unknown>[] = await this.ds.query(
      `SELECT ${ROW_SELECT} FROM users u WHERE ${sql} ORDER BY u.created_at DESC, u.id LIMIT ?`, [...params, EXPORT_MAX]);
    const header = ['id', 'email', 'ho_ten', 'vai_tro', 'trang_thai', 'da_xoa', 'email_xac_thuc', 'cong_ty', 'ngay_tao', 'dang_nhap_gan_nhat'];
    const lines = rows.map(toRow).map((u) => [u.id, u.email, u.fullName, u.role, u.status, u.deleted ? 'yes' : 'no',
      u.emailVerified ? 'yes' : 'no', u.companyName, u.createdAt, u.lastLoginAt].map(csvCell).join(','));
    await this.audit.record({
      actorId: actor.id, actorRole: actor.role, action: 'USER_EXPORT', targetType: 'USER',
      summary: { rows: rows.length, capped: rows.length === EXPORT_MAX, filters: { ...q, page: undefined, size: undefined } },
    });
    // BOM so Excel opens Vietnamese text as UTF-8.
    return `﻿${[header.join(','), ...lines].join('\r\n')}\r\n`;
  }

  // ------------------------------------------------------------------ write helpers

  /** Locks the target row; 404 when it does not exist. */
  private async lockTarget(em: EntityManager, id: string) {
    const [row] = await em.query(
      'SELECT id, email, full_name AS fullName, role_id AS roleId, status, deleted_at AS deletedAt, row_version AS version FROM users WHERE id = ? FOR UPDATE',
      [id]);
    if (!row) throw new NotFoundException('Không tìm thấy tài khoản');
    return { ...row, roleId: Number(row.roleId), version: Number(row.version) } as {
      id: string; email: string; fullName: string; roleId: number; status: AdminUserStatus; deletedAt: Date | null; version: number;
    };
  }

  /**
   * Refuses a change that would leave no usable Admin. Locks every active Admin row first: of two concurrent requests
   * removing the two last Admins, the second waits and then sees only one left.
   */
  private async assertNotLastAdmin(em: EntityManager, targetId: string) {
    const admins: { id: string }[] = await em.query(
      `SELECT id FROM users WHERE role_id = ? AND status = 'ACTIVE' AND deleted_at IS NULL ORDER BY id FOR UPDATE`, [ROLE_IDS.ADMIN]);
    if (admins.some((a) => a.id === targetId) && admins.length <= 1) {
      throw new ConflictException('Không thể thực hiện: đây là quản trị viên đang hoạt động cuối cùng của hệ thống.');
    }
  }

  /** Audits a refused attempt outside the rolled-back transaction, then rethrows. */
  private async denied<T>(actor: Actor, action: string, targetId: string | null, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (e instanceof ConflictException || e instanceof ForbiddenException || e instanceof BadRequestException) {
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action, targetType: 'USER', targetId, outcome: 'DENIED',
          summary: { reason: (e.getResponse() as { message?: string }).message ?? e.message },
        });
      }
      throw e;
    }
  }

  private selfGuard(actor: Actor, targetId: string, what: string) {
    if (actor.id === targetId) throw new ForbiddenException(`Bạn không thể ${what} chính tài khoản đang đăng nhập.`);
  }

  // ------------------------------------------------------------------ create / update

  /**
   * Creates a STUDENT or ADMIN account without a password: a one-time "đặt mật khẩu" link is e-mailed, so the Admin
   * never knows the password. Employer accounts are created by registration (they need a company and its review).
   */
  async create(actor: Actor, dto: CreateAdminUserDto) {
    const email = dto.email.trim().toLowerCase();
    return this.denied(actor, 'USER_CREATE', null, async () => {
      const id = await this.ds.transaction(async (em) => {
        const [exists] = await em.query('SELECT id FROM users WHERE email = ? FOR UPDATE', [email]);
        if (exists) throw new ConflictException('Email đã được sử dụng bởi một tài khoản khác (kể cả tài khoản đã xoá).');
        const [{ uuid }] = await em.query('SELECT UUID() AS uuid');
        await em.query(
          `INSERT INTO users (id, email, password_hash, role_id, full_name, phone, status, email_verified_at)
           VALUES (?, ?, NULL, ?, ?, ?, 'ACTIVE', NULL)`,
          [uuid, email, ROLE_IDS[dto.role], dto.fullName.trim(), dto.phone?.trim() || null]);
        if (dto.role === RoleCode.STUDENT) await em.query('INSERT INTO student_profiles (user_id) VALUES (?)', [uuid]);
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'USER_CREATE', targetType: 'USER', targetId: uuid,
          summary: { role: dto.role, email },
        }, em);
        return uuid as string;
      });
      const inviteSent = await this.auth.sendPasswordReset(id);
      return { ...(await this.detail(id)), inviteSent };
    });
  }

  /** Name / phone / role. `version` is the row_version the form was loaded with. */
  async update(actor: Actor, id: string, dto: UpdateAdminUserDto) {
    const action = dto.role ? 'USER_ROLE_CHANGE' : 'USER_UPDATE';
    return this.denied(actor, action, id, async () => {
      const roleChanged = await this.ds.transaction(async (em) => {
        const user = await this.lockTarget(em, id);
        if (user.version !== dto.version) {
          throw new ConflictException('Tài khoản vừa được người khác cập nhật. Tải lại để xem thay đổi mới nhất rồi sửa lại.');
        }
        if (user.deletedAt) throw new ConflictException('Tài khoản đã bị xoá. Khôi phục trước khi chỉnh sửa.');
        const from = roleFromId(user.roleId);
        const to = dto.role ?? from;
        const changes: Record<string, unknown> = {};
        if (to !== from) {
          this.selfGuard(actor, id, 'đổi vai trò của');
          await this.assertRoleChangeAllowed(em, id, from, to);
          if (from === RoleCode.ADMIN) await this.assertNotLastAdmin(em, id);
          changes.role = { from, to };
        }
        const sets: string[] = ['row_version = row_version + 1'];
        const params: unknown[] = [];
        if (dto.fullName !== undefined && dto.fullName.trim() !== user.fullName) {
          sets.push('full_name = ?'); params.push(dto.fullName.trim()); changes.fullName = true;
        }
        if (dto.phone !== undefined) { sets.push('phone = ?'); params.push(dto.phone.trim() || null); changes.phone = true; }
        if (to !== from) {
          sets.push('role_id = ?'); params.push(ROLE_IDS[to]);
          if (to === RoleCode.STUDENT) await em.query('INSERT IGNORE INTO student_profiles (user_id) VALUES (?)', [id]);
        }
        await em.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
        await this.audit.record({ actorId: actor.id, actorRole: actor.role, action, targetType: 'USER', targetId: id, summary: changes }, em);
        return to !== from;
      });
      // A token carrying the old role must not keep working (AccountStateService also refuses it).
      if (roleChanged) await this.auth.revokeAll(id);
      this.accounts.invalidate(id);
      return this.detail(id);
    });
  }

  /**
   * Only STUDENT ↔ ADMIN. An employer account owns a company, its jobs and applicants; a student cannot become an
   * employer without a company under review. Both go through registration / support instead of a silent role flip.
   */
  private async assertRoleChangeAllowed(em: EntityManager, id: string, from: RoleCode, to: RoleCode) {
    if (from === RoleCode.BUSINESS || to === RoleCode.BUSINESS) {
      throw new ConflictException('Không đổi được vai trò Nhà tuyển dụng: tài khoản này gắn với doanh nghiệp, tin tuyển dụng và hồ sơ ứng tuyển.');
    }
    if (from === RoleCode.STUDENT) {
      const [{ n }] = await em.query(
        `SELECT (SELECT COUNT(*) FROM applications WHERE student_id = ?) + (SELECT COUNT(*) FROM cvs WHERE student_id = ? AND deleted_at IS NULL) AS n`,
        [id, id]);
      if (Number(n) > 0) {
        throw new ConflictException('Sinh viên này đã có CV hoặc đơn ứng tuyển; đổi sang Quản trị viên sẽ làm lẫn dữ liệu cá nhân với quyền quản trị.');
      }
    }
  }

  // ------------------------------------------------------------------ status

  async lock(actor: Actor, id: string, reason: string) {
    return this.denied(actor, 'USER_LOCK', id, async () => {
      await this.ds.transaction(async (em) => {
        this.selfGuard(actor, id, 'khoá');
        const user = await this.lockTarget(em, id);
        if (user.deletedAt) throw new ConflictException('Tài khoản đã bị xoá.');
        if (user.status === 'LOCKED') throw new ConflictException('Tài khoản đã bị khoá trước đó.');
        if (user.roleId === ROLE_IDS.ADMIN) await this.assertNotLastAdmin(em, id);
        await em.query(`UPDATE users SET status = 'LOCKED', row_version = row_version + 1 WHERE id = ?`, [id]);
        await em.getRepository(ModerationRecord).insert({ adminId: actor.id, targetType: 'USER', targetId: id, action: 'LOCK', reason });
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'USER_LOCK', targetType: 'USER', targetId: id,
          summary: { from: user.status, to: 'LOCKED', reason },
        }, em);
      });
      await this.auth.revokeAll(id);
      await this.notifications.notify({ userId: id, type: 'ACCOUNT', title: 'Tài khoản bị khoá', body: `Tài khoản của bạn đã bị khoá. Lý do: ${reason}` });
      return this.detail(id);
    });
  }

  async unlock(actor: Actor, id: string) {
    return this.denied(actor, 'USER_UNLOCK', id, async () => {
      await this.ds.transaction(async (em) => {
        const user = await this.lockTarget(em, id);
        if (user.deletedAt) throw new ConflictException('Tài khoản đã bị xoá. Khôi phục trước.');
        if (user.status !== 'LOCKED') throw new ConflictException('Tài khoản không ở trạng thái khoá.');
        await em.query(`UPDATE users SET status = 'ACTIVE', row_version = row_version + 1 WHERE id = ?`, [id]);
        await em.getRepository(ModerationRecord).insert({ adminId: actor.id, targetType: 'USER', targetId: id, action: 'UNLOCK', reason: null });
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'USER_UNLOCK', targetType: 'USER', targetId: id, summary: { from: 'LOCKED', to: 'ACTIVE' },
        }, em);
      });
      this.accounts.invalidate(id);
      await this.notifications.notify({ userId: id, type: 'ACCOUNT', title: 'Tài khoản đã được mở khoá', body: 'Bạn có thể đăng nhập lại.' });
      return this.detail(id);
    });
  }

  /** Employer approval keeps its existing rule (ModerationService: also verifies the company); audited here. */
  async approve(actor: Actor, id: string) {
    const before = await this.detail(id);
    if (before.deleted) throw new ConflictException('Tài khoản đã bị xoá.');
    await this.moderation.moderateUser(actor.id, id, { action: 'APPROVE' });
    await this.audit.record({
      actorId: actor.id, actorRole: actor.role, action: 'USER_APPROVE', targetType: 'USER', targetId: id,
      summary: { from: before.status, to: 'ACTIVE' },
    });
    this.accounts.invalidate(id);
    return this.detail(id);
  }

  /** Soft delete: data stays, sign-in and sessions stop, the email stays reserved so the account can be restored. */
  async softDelete(actor: Actor, id: string, reason: string | undefined) {
    return this.denied(actor, 'USER_DELETE', id, async () => {
      await this.ds.transaction(async (em) => {
        this.selfGuard(actor, id, 'xoá');
        const user = await this.lockTarget(em, id);
        if (user.deletedAt) throw new ConflictException('Tài khoản đã bị xoá trước đó.');
        if (user.roleId === ROLE_IDS.ADMIN) await this.assertNotLastAdmin(em, id);
        await em.query(
          `UPDATE users SET deleted_at = UTC_TIMESTAMP(3), deleted_by = ?, row_version = row_version + 1 WHERE id = ?`, [actor.id, id]);
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'USER_DELETE', targetType: 'USER', targetId: id,
          summary: { role: roleFromId(user.roleId), status: user.status, reason: reason ?? null },
        }, em);
      });
      await this.auth.revokeAll(id);
      return this.detail(id);
    });
  }

  async restore(actor: Actor, id: string) {
    return this.denied(actor, 'USER_RESTORE', id, async () => {
      await this.ds.transaction(async (em) => {
        const user = await this.lockTarget(em, id);
        if (!user.deletedAt) throw new ConflictException('Tài khoản chưa bị xoá.');
        await em.query(`UPDATE users SET deleted_at = NULL, deleted_by = NULL, row_version = row_version + 1 WHERE id = ?`, [id]);
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'USER_RESTORE', targetType: 'USER', targetId: id,
          summary: { status: user.status },
        }, em);
      });
      this.accounts.invalidate(id);
      return this.detail(id);
    });
  }

  async sendPasswordReset(actor: Actor, id: string) {
    return this.denied(actor, 'USER_PASSWORD_RESET', id, async () => {
      const user = await this.detail(id);
      if (user.deleted) throw new ConflictException('Tài khoản đã bị xoá.');
      if (user.status === 'LOCKED') throw new ConflictException('Tài khoản đang bị khoá. Mở khoá trước khi gửi liên kết.');
      const sent = await this.auth.sendPasswordReset(id);
      if (!sent) throw new ConflictException('Vừa gửi liên kết cho tài khoản này. Vui lòng đợi 1 phút rồi thử lại.');
      await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: 'USER_PASSWORD_RESET', targetType: 'USER', targetId: id });
      return { sent: true };
    });
  }

  // ------------------------------------------------------------------ bulk

  /** At most BULK_MAX accounts; each one is processed and reported on its own (one refusal does not stop the rest). */
  async bulk(actor: Actor, ids: string[], action: BulkUserAction, reason?: string) {
    const unique = [...new Set(ids)];
    if (unique.length > BULK_MAX) throw new BadRequestException(`Tối đa ${BULK_MAX} tài khoản mỗi lần.`);
    if (action === 'LOCK' && !reason?.trim()) throw new BadRequestException('Cần nhập lý do khoá.');
    const results: { id: string; ok: boolean; message?: string }[] = [];
    for (const id of unique) {
      try {
        if (action === 'LOCK') await this.lock(actor, id, reason!.trim());
        else if (action === 'UNLOCK') await this.unlock(actor, id);
        else if (action === 'DELETE') await this.softDelete(actor, id, reason);
        else await this.restore(actor, id);
        results.push({ id, ok: true });
      } catch (e) {
        results.push({ id, ok: false, message: e instanceof Error ? e.message : 'Lỗi' });
      }
    }
    return { action, total: unique.length, succeeded: results.filter((r) => r.ok).length, results };
  }
}

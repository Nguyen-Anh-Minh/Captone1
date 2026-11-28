import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AccountStateService } from '../auth/account-state.service';
import { AuthService } from '../auth/auth.service';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoleCode } from '../users/entities/user.entity';
import { AdminUsersService, BULK_MAX, csvCell } from './admin-users.service';

type Row = { id: string; email: string; fullName: string; roleId: number; status: string; deletedAt: Date | null; version: number };

/**
 * In-memory stand-in for the users table: only the statements AdminUsersService issues. Enough to check the business
 * guards (self, last Admin, version, role rules) and what is written; SQL itself is checked on MySQL by the e2e run.
 */
function fakeDb(rows: Row[]) {
  const writes: { sql: string; params: unknown[] }[] = [];
  const byId = (id: unknown) => rows.find((r) => r.id === id);
  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    if (/FROM users WHERE id = \? FOR UPDATE/.test(sql)) return byId(params[0]) ? [{ ...byId(params[0]) }] : [];
    if (/FROM users WHERE role_id = \? AND status = 'ACTIVE'/.test(sql)) {
      return rows.filter((r) => r.roleId === 3 && r.status === 'ACTIVE' && !r.deletedAt).map((r) => ({ id: r.id }));
    }
    if (/FROM applications WHERE student_id/.test(sql)) return [{ n: 0 }];
    if (/^UPDATE users|^INSERT/.test(sql.trim())) { writes.push({ sql, params }); return { affectedRows: 1 }; }
    if (/FROM users u WHERE u.id = \?/.test(sql)) {
      const r = byId(params[0]);
      return r ? [{ ...r, phone: null, emailVerifiedAt: null, lastLoginAt: null, createdAt: new Date(), companyName: null }] : [];
    }
    if (/SELECT\s+\(SELECT COUNT\(\*\) FROM cvs/.test(sql)) return [{ cvs: 0, applications: 0, jobs: 0, activeSessions: 0 }];
    if (/FROM moderation_records/.test(sql)) return [];
    return [];
  });
  const em = { query, getRepository: () => ({ insert: jest.fn() }) } as unknown as EntityManager;
  const ds = { query, transaction: (fn: (em: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
  return { ds, writes };
}

const admin = (id: string, extra: Partial<Row> = {}): Row =>
  ({ id, email: `${id}@x`, fullName: id, roleId: 3, status: 'ACTIVE', deletedAt: null, version: 1, ...extra });
const student = (id: string, extra: Partial<Row> = {}): Row => ({ ...admin(id), roleId: 1, ...extra });

describe('AdminUsersService', () => {
  let audit: { record: jest.Mock; search: jest.Mock };
  let auth: { revokeAll: jest.Mock; sendPasswordReset: jest.Mock };
  let accounts: { invalidate: jest.Mock };
  let notifications: { notify: jest.Mock };
  const actor = { id: 'a1', role: RoleCode.ADMIN };

  function make(rows: Row[]) {
    const db = fakeDb(rows);
    audit = { record: jest.fn(), search: jest.fn().mockResolvedValue({ items: [], total: 0 }) };
    auth = { revokeAll: jest.fn(), sendPasswordReset: jest.fn().mockResolvedValue(true) };
    accounts = { invalidate: jest.fn() };
    notifications = { notify: jest.fn() };
    const svc = new AdminUsersService(
      db.ds, audit as unknown as AuditService, auth as unknown as AuthService, accounts as unknown as AccountStateService,
      {} as ModerationService, notifications as unknown as NotificationsService,
    );
    return { svc, writes: db.writes };
  }

  describe('lock', () => {
    it('refuses locking your own account and audits the refusal as DENIED', async () => {
      const { svc, writes } = make([admin('a1'), admin('a2')]);
      await expect(svc.lock(actor, 'a1', 'test')).rejects.toBeInstanceOf(ForbiddenException);
      expect(writes).toHaveLength(0);
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'USER_LOCK', outcome: 'DENIED', targetId: 'a1' }));
    });

    it('refuses locking the last active Admin', async () => {
      const { svc, writes } = make([admin('a1', { status: 'LOCKED' }), admin('a2')]);
      await expect(svc.lock(actor, 'a2', 'x')).rejects.toBeInstanceOf(ConflictException);
      expect(writes).toHaveLength(0);
    });

    it('locks another Admin when one more stays active, revokes sessions and audits with the reason', async () => {
      const { svc, writes } = make([admin('a1'), admin('a2')]);
      await svc.lock(actor, 'a2', 'nghỉ việc');
      expect(writes.some((w) => /status = 'LOCKED'/.test(w.sql))).toBe(true);
      expect(auth.revokeAll).toHaveBeenCalledWith('a2');
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'USER_LOCK', targetId: 'a2', summary: { from: 'ACTIVE', to: 'LOCKED', reason: 'nghỉ việc' } }),
        expect.anything());
    });

    it('refuses locking an already locked account', async () => {
      const { svc } = make([admin('a1'), student('s1', { status: 'LOCKED' })]);
      await expect(svc.lock(actor, 's1', 'x')).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('refuses a stale version (another Admin saved in between)', async () => {
      const { svc, writes } = make([admin('a1'), student('s1', { version: 3 })]);
      await expect(svc.update(actor, 's1', { fullName: 'B', version: 2 })).rejects.toThrow('vừa được người khác cập nhật');
      expect(writes).toHaveLength(0);
    });

    it('refuses turning an employer account into another role', async () => {
      const { svc } = make([admin('a1'), { ...student('b1'), roleId: 2 }]);
      await expect(svc.update(actor, 'b1', { role: RoleCode.STUDENT, version: 1 })).rejects.toThrow('Nhà tuyển dụng');
    });

    it('refuses demoting the last active Admin, and changing your own role', async () => {
      const one = make([admin('a1'), admin('a9', { status: 'LOCKED' })]);
      await expect(one.svc.update({ id: 'a2', role: RoleCode.ADMIN }, 'a1', { role: RoleCode.STUDENT, version: 1 }))
        .rejects.toBeInstanceOf(ConflictException);
      const self = make([admin('a1'), admin('a2')]);
      await expect(self.svc.update(actor, 'a1', { role: RoleCode.STUDENT, version: 1 })).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('promotes a student without CV/applications, bumps the version and signs the account out', async () => {
      const { svc, writes } = make([admin('a1'), student('s1')]);
      await svc.update(actor, 's1', { role: RoleCode.ADMIN, version: 1 });
      const upd = writes.find((w) => /^UPDATE users SET/.test(w.sql.trim()))!;
      expect(upd.sql).toContain('row_version = row_version + 1');
      expect(upd.sql).toContain('role_id = ?');
      expect(upd.params).toEqual([3, 's1']);
      expect(auth.revokeAll).toHaveBeenCalledWith('s1');
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'USER_ROLE_CHANGE', summary: { role: { from: 'STUDENT', to: 'ADMIN' } } }), expect.anything());
    });
  });

  describe('soft delete / restore', () => {
    it('refuses deleting yourself', async () => {
      const { svc } = make([admin('a1'), admin('a2')]);
      await expect(svc.softDelete(actor, 'a1', undefined)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('marks the row deleted (no DELETE statement), revokes sessions', async () => {
      const { svc, writes } = make([admin('a1'), student('s1')]);
      await svc.softDelete(actor, 's1', 'spam');
      expect(writes).toHaveLength(1);
      expect(writes[0].sql).toMatch(/SET deleted_at = UTC_TIMESTAMP\(3\), deleted_by = \?/);
      expect(writes.some((w) => /^\s*DELETE\b/i.test(w.sql))).toBe(false);
      expect(auth.revokeAll).toHaveBeenCalledWith('s1');
    });

    it('restore refuses an account that is not deleted', async () => {
      const { svc } = make([admin('a1'), student('s1')]);
      await expect(svc.restore(actor, 's1')).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('bulk', () => {
    it(`refuses more than ${BULK_MAX} accounts`, async () => {
      const { svc } = make([admin('a1')]);
      const ids = Array.from({ length: BULK_MAX + 1 }, (_, i) => `u${i}`);
      await expect(svc.bulk(actor, ids, 'UNLOCK')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reports each account; one refusal (self) does not stop the others', async () => {
      const { svc } = make([admin('a1'), student('s1'), student('s2')]);
      const out = await svc.bulk(actor, ['a1', 's1', 's2'], 'LOCK', 'spam');
      expect(out.succeeded).toBe(2);
      expect(out.results.find((r) => r.id === 'a1')).toEqual(expect.objectContaining({ ok: false }));
    });
  });
});

describe('csvCell', () => {
  it('quotes, doubles quotes and neutralises spreadsheet formulas', () => {
    expect(csvCell('An "B"')).toBe('"An ""B"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe(`"'+1"`);
    expect(csvCell('-2')).toBe(`"'-2"`);
    expect(csvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(csvCell(null)).toBe('""');
  });
});

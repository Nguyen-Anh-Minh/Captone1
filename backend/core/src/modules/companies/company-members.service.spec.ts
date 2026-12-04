import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { CompaniesService } from './companies.service';
import { CompanyMembersService, MAX_COMPANY_MEMBERS } from './company-members.service';

describe('CompanyMembersService', () => {
  const make = (role: 'OWNER' | 'MEMBER', answers: Record<string, unknown[]> = {}) => {
    const sql: { q: string; p: unknown[] }[] = [];
    const answer = (q: string) => Object.entries(answers).find(([k]) => q.includes(k))?.[1] ?? [];
    const em = { query: jest.fn(async (q: string, p: unknown[]) => { sql.push({ q, p }); return answer(q); }) };
    const ds = { query: jest.fn(async (q: string, p: unknown[]) => { sql.push({ q, p }); return answer(q); }),
      transaction: (fn: (e: EntityManager) => unknown) => fn(em as unknown as EntityManager) };
    const companies = { membership: jest.fn().mockResolvedValue({ company: { id: 'c1' }, role }) };
    const auth = { sendPasswordReset: jest.fn().mockResolvedValue(true), revokeAll: jest.fn() };
    const audit = { record: jest.fn() };
    const svc = new CompanyMembersService(ds as unknown as DataSource, companies as unknown as CompaniesService,
      auth as unknown as AuthService, audit as unknown as AuditService);
    return { svc, sql, auth, audit };
  };

  it('owner invites: ACTIVE BUSINESS account, MEMBER row, audit, set-password link', async () => {
    const { svc, sql, auth, audit } = make('OWNER', { 'COUNT(*)': [{ n: '2' }], 'SELECT UUID()': [{ uuid: 'u-new' }] });
    const out = await svc.invite('owner', { email: ' Lan@Company.vn ', fullName: ' Lan ' });
    expect(out).toEqual({ userId: 'u-new', inviteSent: true });
    expect(sql[0].q).toMatch(/FROM companies WHERE id = \? FOR UPDATE/);
    const user = sql.find((x) => x.q.includes('INSERT INTO users'))!;
    expect(user.p).toEqual(['u-new', 'lan@company.vn', 2, 'Lan']);
    expect(sql.find((x) => x.q.includes('INSERT INTO company_members'))!.p).toEqual(['u-new', 'c1', 'owner']);
    expect(audit.record.mock.calls[0][0]).toEqual(expect.objectContaining({ action: 'COMPANY_MEMBER_ADD', actorRole: 'BUSINESS', targetId: 'u-new' }));
    expect(auth.sendPasswordReset).toHaveBeenCalledWith('u-new');
  });

  it('only the owner invites or removes; a member gets 403 and nothing is written', async () => {
    const { svc, sql } = make('MEMBER');
    await expect(svc.invite('m1', { email: 'a@b.vn', fullName: 'A' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.remove('m1', 'm2')).rejects.toBeInstanceOf(ForbiddenException);
    expect(sql).toHaveLength(0);
  });

  it(`refuses the ${MAX_COMPANY_MEMBERS + 1}th account and an e-mail already used`, async () => {
    await expect(make('OWNER', { 'COUNT(*)': [{ n: String(MAX_COMPANY_MEMBERS) }] }).svc.invite('o', { email: 'a@b.vn', fullName: 'A' }))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(make('OWNER', { 'COUNT(*)': [{ n: '1' }], 'FROM users WHERE email': [{ id: 'x' }] }).svc.invite('o', { email: 'a@b.vn', fullName: 'A' }))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('remove: deletes the membership, LOCKS the account, audits, revokes its sessions', async () => {
    const { svc, sql, auth, audit } = make('OWNER', { 'SELECT role FROM company_members': [{ role: 'MEMBER' }] });
    await svc.remove('owner', 'm2');
    expect(sql.some((x) => /^DELETE FROM company_members/.test(x.q))).toBe(true);
    expect(sql.find((x) => x.q.includes("SET status = 'LOCKED'"))!.p).toEqual(['m2']);
    expect(audit.record.mock.calls[0][0].action).toBe('COMPANY_MEMBER_REMOVE');
    expect(auth.revokeAll).toHaveBeenCalledWith('m2');
  });

  it('remove: never the owner, never oneself, never someone of another company', async () => {
    await expect(make('OWNER').svc.remove('o', 'o')).rejects.toBeInstanceOf(BadRequestException);
    await expect(make('OWNER', { 'SELECT role FROM company_members': [{ role: 'OWNER' }] }).svc.remove('o', 'x')).rejects.toBeInstanceOf(BadRequestException);
    await expect(make('OWNER').svc.remove('o', 'other')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('list marks the caller and returns the caller role', async () => {
    const { svc } = make('MEMBER', { 'FROM company_members m JOIN users': [
      { userId: 'o', fullName: 'Owner', email: 'o@c.vn', role: 'OWNER', status: 'ACTIVE', joinedAt: new Date() },
      { userId: 'm1', fullName: 'Me', email: 'm@c.vn', role: 'MEMBER', status: 'ACTIVE', joinedAt: new Date() },
    ] });
    const out = await svc.list('m1');
    expect(out.myRole).toBe('MEMBER');
    expect(out.members.map((m) => m.isMe)).toEqual([false, true]);
  });
});

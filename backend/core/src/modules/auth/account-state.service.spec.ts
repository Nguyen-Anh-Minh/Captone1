import { DataSource } from 'typeorm';
import { RoleCode } from '../users/entities/user.entity';
import { ACCOUNT_STATE_TTL_MS, AccountStateService } from './account-state.service';

/** MASTER PROMPT Flow F: lock / soft delete / role change stop an access token on the next request. */
describe('AccountStateService', () => {
  let row: { role_id: number; status: string; deleted_at: Date | null } | undefined;
  let query: jest.Mock;
  let svc: AccountStateService;

  beforeEach(() => {
    row = { role_id: 1, status: 'ACTIVE', deleted_at: null };
    query = jest.fn(async () => (row ? [row] : []));
    svc = new AccountStateService({ query } as unknown as DataSource);
  });

  it('allows an active account whose role matches the token', async () => {
    await expect(svc.allows('u1', RoleCode.STUDENT)).resolves.toBe(true);
  });

  it('refuses a locked, a soft-deleted and an unknown account', async () => {
    row = { role_id: 1, status: 'LOCKED', deleted_at: null };
    await expect(svc.allows('u1', RoleCode.STUDENT)).resolves.toBe(false);
    row = { role_id: 1, status: 'ACTIVE', deleted_at: new Date() };
    await expect(svc.allows('u2', RoleCode.STUDENT)).resolves.toBe(false);
    row = undefined;
    await expect(svc.allows('u3', RoleCode.STUDENT)).resolves.toBe(false);
  });

  it('refuses a token that still carries the role the account had before a change', async () => {
    row = { role_id: 3, status: 'ACTIVE', deleted_at: null };
    await expect(svc.allows('u1', RoleCode.STUDENT)).resolves.toBe(false);
  });

  it('reuses the answer within the TTL, re-reads after it or after invalidate()', async () => {
    const t0 = 1_000_000;
    await svc.allows('u1', RoleCode.STUDENT, t0);
    await svc.allows('u1', RoleCode.STUDENT, t0 + 100);
    expect(query).toHaveBeenCalledTimes(1);
    row = { role_id: 1, status: 'LOCKED', deleted_at: null };
    svc.invalidate('u1');
    await expect(svc.allows('u1', RoleCode.STUDENT, t0 + 200)).resolves.toBe(false);
    row = { role_id: 1, status: 'ACTIVE', deleted_at: null };
    await expect(svc.allows('u1', RoleCode.STUDENT, t0 + 300 + ACCOUNT_STATE_TTL_MS)).resolves.toBe(true);
    expect(query).toHaveBeenCalledTimes(3);
  });
});

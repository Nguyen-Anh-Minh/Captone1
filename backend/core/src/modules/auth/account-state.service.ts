import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ROLE_IDS, RoleCode } from '../users/entities/user.entity';

/** How long one account check is reused for the same user (one Core process; Admin writes invalidate at once). */
export const ACCOUNT_STATE_TTL_MS = 5_000;

interface State { roleId: number; usable: boolean; at: number }

/**
 * MASTER PROMPT Flow F: a locked, soft-deleted or re-roled account must stop working on the next request, not when
 * its 15-minute access token expires. The global AuthGuard asks this service on every authenticated request:
 * one primary-key read per user every few seconds, cleared immediately by the Admin actions of this process.
 */
@Injectable()
export class AccountStateService {
  private readonly cache = new Map<string, State>();

  constructor(private readonly ds: DataSource) {}

  async allows(userId: string, role: RoleCode, now = Date.now()): Promise<boolean> {
    let state = this.cache.get(userId);
    if (!state || now - state.at > ACCOUNT_STATE_TTL_MS) {
      const rows: { role_id: number; status: string; deleted_at: Date | null }[] = await this.ds.query(
        'SELECT role_id, status, deleted_at FROM users WHERE id = ?', [userId]);
      const row = rows[0];
      state = { roleId: row ? Number(row.role_id) : -1, usable: !!row && row.status === 'ACTIVE' && !row.deleted_at, at: now };
      this.cache.set(userId, state);
      if (this.cache.size > 10_000) this.cache.delete(this.cache.keys().next().value as string);
    }
    // A token issued before a role change carries the old role: refuse it, the client signs in again.
    return state.usable && state.roleId === ROLE_IDS[role];
  }

  invalidate(userId: string): void {
    this.cache.delete(userId);
  }
}

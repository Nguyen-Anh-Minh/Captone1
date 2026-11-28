import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { currentRequestId } from '../../common/context/request-context';
import { AdminAuditLog, type AuditOutcome } from './entities/admin-audit-log.entity';

export interface AuditEntry {
  actorId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  outcome?: AuditOutcome;
  /** Safe summary only: field names, old/new role or status, counts. Never passwords, tokens or CV text. */
  summary?: Record<string, unknown> | null;
}

export interface AuditQuery {
  action?: string;
  targetType?: string;
  targetId?: string;
  actorId?: string;
  outcome?: AuditOutcome;
  from?: Date;
  to?: Date;
  page: number;
  size: number;
}

/** Keys that must never reach the audit table, whatever a caller passes. */
const FORBIDDEN_KEYS = /pass|token|secret|hash|cv_?text|content/i;

export function safeSummary(summary: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!summary) return null;
  return Object.fromEntries(Object.entries(summary).filter(([k]) => !FORBIDDEN_KEYS.test(k)));
}

/** Audit trail of Admin actions (MASTER PROMPT §22.11). Write inside the caller's transaction when there is one. */
@Injectable()
export class AuditService {
  constructor(@InjectRepository(AdminAuditLog) private readonly logs: Repository<AdminAuditLog>) {}

  async record(entry: AuditEntry, em?: EntityManager): Promise<void> {
    const summary = safeSummary(entry.summary);
    // Plain INSERT: TypeORM's partial-entity typing does not accept an arbitrary JSON object for a json column.
    await (em ?? this.logs.manager).query(
      `INSERT INTO admin_audit_logs (actor_id, actor_role, action, target_type, target_id, outcome, request_id, summary)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [entry.actorId, entry.actorRole, entry.action, entry.targetType, entry.targetId ?? null, entry.outcome ?? 'SUCCESS',
        currentRequestId() ?? null, summary ? JSON.stringify(summary) : null]);
  }

  async search(q: AuditQuery) {
    const qb = this.logs.createQueryBuilder('l')
      .leftJoin('users', 'u', 'u.id = l.actor_id')
      .select(['l.id AS id', 'l.actor_id AS actorId', 'u.full_name AS actorName', 'u.email AS actorEmail', 'l.actor_role AS actorRole',
        'l.action AS action', 'l.target_type AS targetType', 'l.target_id AS targetId', 'l.outcome AS outcome',
        'l.request_id AS requestId', 'l.summary AS summary', 'l.created_at AS createdAt']);
    if (q.action) qb.andWhere('l.action = :action', { action: q.action });
    if (q.targetType) qb.andWhere('l.target_type = :tt', { tt: q.targetType });
    if (q.targetId) qb.andWhere('l.target_id = :tid', { tid: q.targetId });
    if (q.actorId) qb.andWhere('l.actor_id = :aid', { aid: q.actorId });
    if (q.outcome) qb.andWhere('l.outcome = :o', { o: q.outcome });
    if (q.from) qb.andWhere('l.created_at >= :from', { from: q.from });
    if (q.to) qb.andWhere('l.created_at < :to', { to: q.to });
    const total = await qb.clone().select('COUNT(*)', 'n').getRawOne<{ n: string }>();
    const rows: Record<string, unknown>[] = await qb.orderBy('l.created_at', 'DESC').addOrderBy('l.id', 'DESC')
      .offset((q.page - 1) * q.size).limit(q.size).getRawMany();
    return {
      items: rows.map((r) => ({ ...r, id: String(r.id), summary: typeof r.summary === 'string' ? JSON.parse(r.summary) : r.summary })),
      total: Number(total?.n ?? 0),
    };
  }

  /** Distinct action names for the filter of the audit page. */
  async actions(): Promise<string[]> {
    const rows: { action: string }[] = await this.logs.createQueryBuilder('l').select('DISTINCT l.action', 'action').orderBy('action').getRawMany();
    return rows.map((r) => r.action);
  }
}

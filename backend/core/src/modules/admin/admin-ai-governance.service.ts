import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import type { Actor } from './admin-ai-ops.service';
import type { CreateAiModelDto } from './dto/ai-models.dto';

const RATINGS = ['TOO_HIGH', 'ABOUT_RIGHT', 'TOO_LOW'] as const;

/**
 * AI governance on the Admin "Vận hành AI" page (migration 0039):
 *  - TC-AI-08: registry of approved provider / model / version / prompt version combinations, each combination once.
 *    It is a governance list: the AI Service keeps reading its runtime model from its own settings, so the page also
 *    shows which models the logs say are actually running, and whether each one is registered.
 *  - TC-JB-11: students' feedback on match scores, for reviewing the scoring (never changes a score).
 */
@Injectable()
export class AdminAiGovernanceService {
  constructor(private readonly ds: DataSource, private readonly audit: AuditService) {}

  async listModels() {
    const [models, seen] = await Promise.all([
      this.ds.query(
        `SELECT r.id, r.provider, r.model, r.model_version AS modelVersion, r.prompt_version AS promptVersion, r.purpose,
                r.status, r.note, r.created_at AS createdAt, r.retired_at AS retiredAt, u.full_name AS createdByName
           FROM ai_model_registry r LEFT JOIN users u ON u.id = r.created_by
          ORDER BY r.status = 'ACTIVE' DESC, r.created_at DESC`),
      this.ds.query(
        `SELECT provider_model AS providerModel, request_type AS requestType, COUNT(*) AS calls, MAX(created_at) AS lastSeen
           FROM ai_activity_logs
          WHERE provider_model IS NOT NULL AND created_at > UTC_TIMESTAMP(3) - INTERVAL 30 DAY
          GROUP BY provider_model, request_type ORDER BY lastSeen DESC LIMIT 50`),
    ]);
    const active = (models as { model: string; promptVersion: string; status: string }[]).filter((m) => m.status === 'ACTIVE');
    return {
      models,
      running: (seen as { providerModel: string; calls: string }[]).map((r) => ({
        ...r, calls: Number(r.calls),
        // Logged as "model|prompt@n": a registration with a prompt version must match that prompt too (D-01).
        registered: active.some((m) => {
          const [model, prompt = ''] = r.providerModel.toLowerCase().split('|');
          return model.includes(m.model.toLowerCase()) && (!m.promptVersion || prompt === m.promptVersion.toLowerCase());
        }),
      })),
    };
  }

  async createModel(actor: Actor, dto: CreateAiModelDto) {
    const combo = [dto.provider.trim(), dto.model.trim(), dto.modelVersion?.trim() ?? '', dto.promptVersion?.trim() ?? ''];
    const dup: { id: number }[] = await this.ds.query(
      `SELECT id FROM ai_model_registry WHERE provider = ? AND model = ? AND model_version = ? AND prompt_version = ?`, combo);
    if (dup.length) throw new ConflictException('Tổ hợp nhà cung cấp, model, phiên bản và phiên bản prompt này đã được đăng ký.');
    const id = await this.ds.transaction(async (em) => {
      const res: { insertId: number } = await em.query(
        `INSERT INTO ai_model_registry (provider, model, model_version, prompt_version, purpose, note, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, [...combo, dto.purpose, dto.note?.trim() || null, actor.id],
      ).catch((e: { code?: string }) => {
        // Two Admins registering the same combination at once: the unique index decides.
        if (e.code === 'ER_DUP_ENTRY') throw new ConflictException('Tổ hợp nhà cung cấp, model, phiên bản và phiên bản prompt này đã được đăng ký.');
        throw e;
      });
      await this.audit.record({
        actorId: actor.id, actorRole: actor.role, action: 'AI_MODEL_REGISTER', targetType: 'AI_MODEL', targetId: String(res.insertId),
        summary: { provider: combo[0], model: combo[1], modelVersion: combo[2], promptVersion: combo[3], purpose: dto.purpose },
      }, em);
      return res.insertId;
    });
    return { id };
  }

  async retireModel(actor: Actor, id: number) {
    const rows: { status: string }[] = await this.ds.query('SELECT status FROM ai_model_registry WHERE id = ?', [id]);
    if (!rows.length) throw new NotFoundException();
    if (rows[0].status === 'RETIRED') return { id, status: 'RETIRED' };
    await this.ds.transaction(async (em) => {
      await em.query(`UPDATE ai_model_registry SET status = 'RETIRED', retired_at = UTC_TIMESTAMP(3) WHERE id = ?`, [id]);
      await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: 'AI_MODEL_RETIRE', targetType: 'AI_MODEL', targetId: String(id) }, em);
    });
    return { id, status: 'RETIRED' };
  }

  async matchFeedback(days: number) {
    const d = Math.max(1, Math.min(90, Math.floor(days)));
    const [counts, latest] = await Promise.all([
      this.ds.query(
        `SELECT rating, COUNT(*) AS c FROM ai_feedback
          WHERE result_type = 'MATCH' AND rating IS NOT NULL AND created_at > UTC_TIMESTAMP(3) - INTERVAL ${d} DAY GROUP BY rating`),
      this.ds.query(
        `SELECT f.rating, f.message AS note, COALESCE(f.updated_at, f.created_at) AS feedbackAt, j.id AS jobId, j.title AS jobTitle,
                m.display_score AS score, m.okf_version AS okfVersion
           FROM ai_feedback f
           LEFT JOIN job_postings j ON j.id = f.job_id
           LEFT JOIN match_results m ON m.id = f.result_id
          WHERE f.result_type = 'MATCH' AND f.rating IS NOT NULL
          ORDER BY feedbackAt DESC LIMIT 20`),
    ]);
    const by: Record<string, number> = Object.fromEntries(RATINGS.map((r) => [r, 0]));
    for (const row of counts as { rating: string; c: string }[]) by[row.rating] = Number(row.c);
    return {
      days: d, counts: by,
      latest: (latest as Record<string, unknown>[]).map((r) => ({ ...r, score: r.score == null ? null : Number(r.score) })),
    };
  }
}

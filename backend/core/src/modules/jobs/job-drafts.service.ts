import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CompaniesService } from '../companies/companies.service';

/** A draft holds form values only (no file); 100 KB is far above a full 7-step job form. */
export const MAX_DRAFT_BYTES = 100_000;

export interface JobDraftView { values: Record<string, unknown>; step: number | null; updatedAt: Date }

/**
 * Server copy of the HR job wizard draft (TC-JB-17, migration 0039 job_drafts): one draft per HR account, so it can
 * be continued from any browser. It is not a job: nothing is published, moderated or matched until the HR submits.
 */
@Injectable()
export class JobDraftsService {
  constructor(private readonly ds: DataSource, private readonly companies: CompaniesService) {}

  async get(userId: string): Promise<JobDraftView | null> {
    const { company } = await this.companies.membership(userId);
    const rows: { payload: unknown; updatedAt: Date }[] = await this.ds.query(
      'SELECT payload, updated_at AS updatedAt FROM job_drafts WHERE user_id = ? AND company_id = ?', [userId, company.id]);
    if (!rows.length) return null;
    const p = (typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload) as { values?: Record<string, unknown>; step?: number };
    return { values: p.values ?? {}, step: typeof p.step === 'number' ? p.step : null, updatedAt: rows[0].updatedAt };
  }

  async save(userId: string, values: Record<string, unknown>, step?: number): Promise<JobDraftView> {
    const { company } = await this.companies.membership(userId);
    const json = JSON.stringify({ values, step: step ?? null });
    if (Buffer.byteLength(json, 'utf8') > MAX_DRAFT_BYTES) throw new BadRequestException('Bản nháp quá lớn để lưu.');
    await this.ds.query(
      `INSERT INTO job_drafts (user_id, company_id, payload) VALUES (?, ?, CAST(? AS JSON))
       ON DUPLICATE KEY UPDATE company_id = VALUES(company_id), payload = VALUES(payload), updated_at = UTC_TIMESTAMP(3)`,
      [userId, company.id, json]);
    return { values, step: step ?? null, updatedAt: new Date() };
  }

  async remove(userId: string): Promise<void> {
    await this.ds.query('DELETE FROM job_drafts WHERE user_id = ?', [userId]);
  }
}

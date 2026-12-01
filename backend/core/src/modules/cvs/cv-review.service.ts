import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ProfileService } from '../profile/profile.service';
import { CvsService, ReviewedCvData, parseReviewed } from './cvs.service';
import { CvReviewDataDto, SaveCvReviewDto } from './dto/cv-review.dto';

const CHANGED = 'CV hiện tại đã thay đổi (vừa tải bản mới). Hãy tải lại trang để xem dữ liệu mới.';
const STALE = 'Dữ liệu đã được lưu ở một tab hoặc thiết bị khác. Hãy tải lại trang rồi sửa tiếp.';

/** Optional text: trimmed, empty → null. */
const opt = (v: string | null | undefined) => (v ?? '').trim() || null;

export function normaliseReview(d: CvReviewDataDto): ReviewedCvData {
  return {
    education: d.education.map((e) => ({ school: e.school.trim(), degree: opt(e.degree), period: opt(e.period), gpa: opt(e.gpa) })),
    experience: d.experience.map((x) => ({
      role: x.role.trim(), organization: opt(x.organization), period: opt(x.period),
      highlights: x.highlights.map((h) => h.trim()).filter(Boolean),
    })),
    certifications: d.certifications.map((c) => ({ name: c.name.trim(), issuer: opt(c.issuer), year: opt(c.year) })),
  };
}

/**
 * The student reviews what was read from the current CV version (education, experience, certifications), corrects it
 * and confirms it (docs/CV_REVIEW_CONFIRM_PLAN.md). The AI's copy (`parsed_data`, ADR-05) is never changed; scoring
 * (OKF) still uses the AI's copy — the confirmed copy is for display. Content is never logged.
 */
@Injectable()
export class CvReviewService {
  private readonly logger = new Logger(CvReviewService.name);

  constructor(
    private readonly ds: DataSource,
    private readonly cvs: CvsService,
    private readonly profiles: ProfileService,
  ) {}

  async get(studentId: string) {
    const ai = await this.cvs.highlightsFromAi(studentId);
    if (!ai.cvVersionId) {
      return { cvVersionId: null, status: null, ai: null, saved: null, rowVersion: 0, confirmedAt: null, previous: null };
    }
    const rows: { data: unknown; row_version: number; confirmed_at: Date | null }[] = await this.ds.query(
      'SELECT data, row_version, confirmed_at FROM cv_confirmed_data WHERE cv_version_id = ? AND student_id = ?',
      [ai.cvVersionId, studentId],
    );
    const row = rows[0];
    // A newer CV starts from the AI's reading again; the last confirmed copy of an older version can be reused.
    let previous: { data: ReviewedCvData; confirmedAt: Date } | null = null;
    if (!row) {
      const prev: { data: unknown; confirmed_at: Date }[] = await this.ds.query(
        `SELECT data, confirmed_at FROM cv_confirmed_data
          WHERE student_id = ? AND cv_version_id <> ? AND confirmed_at IS NOT NULL
          ORDER BY confirmed_at DESC LIMIT 1`,
        [studentId, ai.cvVersionId],
      );
      if (prev.length) previous = { data: parseReviewed(prev[0].data), confirmedAt: prev[0].confirmed_at };
    }
    const h = ai.highlights;
    return {
      cvVersionId: ai.cvVersionId,
      status: ai.status,
      ai: h ? { education: h.education, experience: h.experience, certifications: h.certifications } : null,
      saved: row ? parseReviewed(row.data) : null,
      rowVersion: row ? Number(row.row_version) : 0,
      confirmedAt: row?.confirmed_at ?? null,
      previous,
    };
  }

  async save(studentId: string, dto: SaveCvReviewDto) {
    // Only the student's CURRENT CV version can be reviewed: this also proves ownership.
    const profile = await this.profiles.get(studentId);
    if (!profile.cvSourceVersionId || profile.cvSourceVersionId !== dto.cvVersionId) throw new ConflictException(CHANGED);
    const data = normaliseReview(dto.data);
    const json = JSON.stringify(data);
    try {
      const out = await this.ds.transaction(async (em) => {
        const rows: { row_version: number }[] = await em.query(
          'SELECT row_version FROM cv_confirmed_data WHERE cv_version_id = ? FOR UPDATE', [dto.cvVersionId],
        );
        if (!rows.length) {
          if (dto.rowVersion !== 0) throw new ConflictException(STALE);
          await em.query(
            `INSERT INTO cv_confirmed_data (cv_version_id, student_id, data, row_version, confirmed_at)
             VALUES (?, ?, CAST(? AS JSON), 1, ${dto.confirm ? 'CURRENT_TIMESTAMP(3)' : 'NULL'})`,
            [dto.cvVersionId, studentId, json],
          );
        } else {
          if (Number(rows[0].row_version) !== dto.rowVersion) throw new ConflictException(STALE);
          await em.query(
            `UPDATE cv_confirmed_data SET data = CAST(? AS JSON), row_version = row_version + 1,
                    confirmed_at = ${dto.confirm ? 'CURRENT_TIMESTAMP(3)' : 'NULL'}
              WHERE cv_version_id = ? AND student_id = ?`,
            [json, dto.cvVersionId, studentId],
          );
        }
        const after: { row_version: number; confirmed_at: Date | null }[] = await em.query(
          'SELECT row_version, confirmed_at FROM cv_confirmed_data WHERE cv_version_id = ?', [dto.cvVersionId],
        );
        return { rowVersion: Number(after[0].row_version), confirmedAt: after[0].confirmed_at };
      });
      this.logger.log(`cv review saved version=${dto.cvVersionId} confirm=${dto.confirm} `
        + `edu=${data.education.length} exp=${data.experience.length} cert=${data.certifications.length}`);
      return { cvVersionId: dto.cvVersionId, saved: data, ...out };
    } catch (e) {
      // Two first saves at the same moment: the second INSERT hits the primary key.
      if ((e as { code?: string }).code === 'ER_DUP_ENTRY' || /Duplicate entry/.test((e as Error).message ?? '')) {
        throw new ConflictException(STALE);
      }
      throw e;
    }
  }
}

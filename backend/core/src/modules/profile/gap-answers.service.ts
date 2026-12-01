import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GapAnswer, GapKind, SaveGapAnswerDto } from './dto/gap-answer.dto';

/** A student keeps at most this many answers (one per skill / qualification name). */
export const MAX_GAP_ANSWERS = 100;

export interface GapAnswerView { kind: GapKind; item: string; answer: GapAnswer; note: string | null; updatedAt: Date }

/** Same name, any case / spacing / Vietnamese diacritics → same key ("ReactJS " and "reactjs" are one answer). */
export function gapKey(item: string): string {
  return item.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 160);
}

/**
 * "Bổ sung thông tin cho yêu cầu" (M8 skill-gap answers): the student's own answer to a requirement the match
 * explanation shows as missing or to verify. Decision 2026-11-28: shown to the student and to HR of jobs the student
 * applied to, always as "tự khai, chưa xác minh"; NEVER sent to OKF and never changes a score or a ranking. The way to
 * raise a score stays the same: put it in the CV or pass the skill assessment.
 */
@Injectable()
export class GapAnswersService {
  constructor(private readonly ds: DataSource) {}

  async list(studentId: string): Promise<GapAnswerView[]> {
    const rows: { kind: GapKind; item_label: string; answer: GapAnswer; note: string | null; updated_at: Date }[] = await this.ds.query(
      'SELECT kind, item_label, answer, note, updated_at FROM student_gap_answers WHERE student_id = ? ORDER BY updated_at DESC',
      [studentId]);
    return rows.map((r) => ({ kind: r.kind, item: r.item_label, answer: r.answer, note: r.note, updatedAt: r.updated_at }));
  }

  async save(studentId: string, dto: SaveGapAnswerDto): Promise<GapAnswerView[]> {
    const label = dto.item.trim().replace(/\s+/g, ' ');
    const key = gapKey(label);
    if (!key) throw new BadRequestException('Thiếu tên yêu cầu.');
    const note = dto.note?.trim() || null;
    await this.ds.transaction(async (em) => {
      // Lock the student's row in users (primary key) so the count check below cannot be raced by another tab.
      await em.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [studentId]);
      const [{ n }] = await em.query(
        'SELECT COUNT(*) AS n FROM student_gap_answers WHERE student_id = ? AND NOT (kind = ? AND item_key = ?)',
        [studentId, dto.kind, key]);
      if (Number(n) >= MAX_GAP_ANSWERS) throw new BadRequestException(`Tối đa ${MAX_GAP_ANSWERS} câu trả lời; hãy xoá bớt câu cũ.`);
      await em.query(
        `INSERT INTO student_gap_answers (student_id, kind, item_key, item_label, answer, note) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE item_label = VALUES(item_label), answer = VALUES(answer), note = VALUES(note)`,
        [studentId, dto.kind, key, label, dto.answer, note]);
    });
    return this.list(studentId);
  }

  async remove(studentId: string, kind: GapKind, item: string): Promise<GapAnswerView[]> {
    await this.ds.query('DELETE FROM student_gap_answers WHERE student_id = ? AND kind = ? AND item_key = ?', [studentId, kind, gapKey(item)]);
    return this.list(studentId);
  }
}

import { BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { gapKey, GapAnswersService, MAX_GAP_ANSWERS } from './gap-answers.service';

describe('GapAnswersService', () => {
  const make = (count = 0) => {
    const sql: { q: string; p: unknown[] }[] = [];
    const em = { query: jest.fn(async (q: string, p: unknown[]) => { sql.push({ q, p }); return /COUNT/.test(q) ? [{ n: String(count) }] : []; }) };
    const ds = {
      query: jest.fn().mockResolvedValue([{ kind: 'SKILL', item_label: 'React', answer: 'HAVE', note: null, updated_at: new Date() }]),
      transaction: (fn: (e: EntityManager) => unknown) => fn(em as unknown as EntityManager),
    };
    return { svc: new GapAnswersService(ds as unknown as DataSource), sql, ds };
  };

  it('one key per name whatever the case, spacing or diacritics', () => {
    expect(gapKey('  ReactJS ')).toBe(gapKey('reactjs'));
    expect(gapKey('Chứng chỉ  hành nghề')).toBe('chung chi hanh nghe');
  });

  it('upserts the answer under the student, trimmed, and returns the list', async () => {
    const { svc, sql } = make();
    const out = await svc.save('s1', { kind: 'SKILL', item: ' React ', answer: 'HAVE', note: '  đồ án 6 tháng ' });
    expect(sql[0].q).toMatch(/FROM users WHERE id = \? FOR UPDATE/);
    const ins = sql.find((x) => x.q.includes('INSERT INTO student_gap_answers'))!;
    expect(ins.p).toEqual(['s1', 'SKILL', 'react', 'React', 'HAVE', 'đồ án 6 tháng']);
    expect(out).toEqual([expect.objectContaining({ item: 'React', answer: 'HAVE' })]);
  });

  it(`refuses a new answer beyond ${MAX_GAP_ANSWERS}`, async () => {
    const { svc, sql } = make(MAX_GAP_ANSWERS);
    await expect(svc.save('s1', { kind: 'SKILL', item: 'Go', answer: 'NO' })).rejects.toBeInstanceOf(BadRequestException);
    expect(sql.some((x) => x.q.includes('INSERT'))).toBe(false);
  });

  it('deletes only the student own answer, by normalised key', async () => {
    const { svc, ds } = make();
    await svc.remove('s1', 'QUALIFICATION', 'Bằng Đại học');
    expect(ds.query.mock.calls[0]).toEqual([expect.stringMatching(/^DELETE FROM student_gap_answers WHERE student_id = \?/), ['s1', 'QUALIFICATION', 'bang dai hoc']]);
  });
});

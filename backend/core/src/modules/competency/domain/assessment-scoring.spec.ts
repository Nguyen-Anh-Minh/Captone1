import { confidenceOf, gradeAttempt, gradeChoice, RubricRules, SnapshotQuestion } from './assessment-scoring';

const rules: RubricRules = { passRatio: 0.6, minAnsweredRatio: 0.8, minQuestionsPerLevel: 3, maxConfidence: 0.9 };

/** 3 questions per level 1..5, answer key "A"; ids level*10 + 1..3. */
const bank: SnapshotQuestion[] = [1, 2, 3, 4, 5].flatMap((level) => [1, 2, 3].map((n) => ({
  id: level * 10 + n, competencyCode: `L${level}`, competencyName: `Level ${level}`, level, maxPoints: 1, answerKey: 'A',
})));

/** Answers: per level, how many of its 3 questions are right (the rest wrong, not blank). */
const answersFor = (rightPerLevel: number[]) => new Map<number, string | null>(bank.map((q) => {
  const n = q.id % 10;
  return [q.id, n <= rightPerLevel[q.level - 1] ? 'A' : 'B'] as [number, string | null];
}));

describe('gradeChoice', () => {
  it('awards the points only for the key; blank is 0', () => {
    expect(gradeChoice({ answerKey: 'B', maxPoints: 2 }, 'B')).toBe(2);
    expect(gradeChoice({ answerKey: 'B', maxPoints: 2 }, 'C')).toBe(0);
    expect(gradeChoice({ answerKey: 'B', maxPoints: 2 }, null)).toBe(0);
  });
});

describe('gradeAttempt', () => {
  it('places the student at the highest level whose lower groups all pass', () => {
    const out = gradeAttempt(bank, answersFor([3, 2, 2, 1, 3]), rules);
    expect(out).toMatchObject({ result: 'ASSESSED', assessedLevel: 3 });
    expect(out.levels.map((l) => l.passed)).toEqual([true, true, true, false, true]);
    expect(out.competencies[0]).toMatchObject({ code: 'L1', earned: 3, max: 3, answered: 3, total: 3 });
  });

  it('gives level 0 (assessed) when Level 1 is not met', () => {
    const out = gradeAttempt(bank, answersFor([1, 3, 3, 3, 3]), rules);
    expect(out).toMatchObject({ result: 'ASSESSED', assessedLevel: 0 });
  });

  it('returns INSUFFICIENT_DATA, not level 0, when too few questions are answered', () => {
    const partial = new Map<number, string | null>(bank.map((q) => [q.id, q.level <= 2 ? 'A' : null]));
    const out = gradeAttempt(bank, partial, rules);
    expect(out).toMatchObject({ result: 'INSUFFICIENT_DATA', assessedLevel: null, confidence: 0 });
    expect(out.answeredRatio).toBe(0.4);
  });

  it('returns INSUFFICIENT_DATA when the Level 1 group is too small to judge', () => {
    const small = bank.filter((q) => !(q.level === 1 && q.id % 10 === 3));
    expect(gradeAttempt(small, answersFor([3, 3, 3, 3, 3]), rules).result).toBe('INSUFFICIENT_DATA');
  });

  it('counts unanswered shown questions as 0 points but still grades when enough are answered', () => {
    const answers = answersFor([3, 3, 3, 3, 3]);
    answers.set(53, null);
    answers.set(43, null);
    const out = gradeAttempt(bank, answers, rules);
    expect(out.result).toBe('ASSESSED');
    expect(out.assessedLevel).toBe(5);
    expect(out.score).toBeCloseTo(13 / 15, 4);
  });
});

describe('confidenceOf', () => {
  it('drops when a harder group passes while an easier one fails, and never exceeds the cap', () => {
    const levels = (passed: boolean[]) => passed.map((p, i) => ({ level: i + 1, earned: 0, max: 3, questions: 3, passed: p }));
    const clean = confidenceOf(levels([true, true, false, false, false]), 1, 15, rules);
    const mixed = confidenceOf(levels([true, false, true, false, true]), 1, 15, rules);
    expect(clean).toBe(0.9);
    expect(mixed).toBeLessThan(clean);
  });
});

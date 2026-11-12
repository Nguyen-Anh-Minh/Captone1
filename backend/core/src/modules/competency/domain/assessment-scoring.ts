/**
 * Deterministic grading of a skill assessment (Core owns the score; an LLM never decides it).
 * Pure: no Nest or TypeORM imports. Every threshold comes from the rubric version, not from code.
 *
 * Level semantics:
 *  - INSUFFICIENT_DATA: too few answers/questions to place the student; assessedLevel = null.
 *  - ASSESSED, level 0: assessed, and the Level 1 competencies were not met.
 *  - ASSESSED, level 1–5: highest L such that every competency group of level 1..L passed.
 */

export interface RubricRules {
  /** Share of a level group's points needed to pass it (0–1). */
  passRatio: number;
  /** Share of the questions that must be answered for a result (0–1). */
  minAnsweredRatio: number;
  /** A level group with fewer questions cannot be passed; the Level 1 group needs it or the result is INSUFFICIENT_DATA. */
  minQuestionsPerLevel: number;
  /** Cap while the question bank is not calibrated on real data. */
  maxConfidence: number;
}

export interface SnapshotQuestion {
  id: number;
  competencyCode: string;
  competencyName: string;
  level: number;
  maxPoints: number;
  answerKey: string;
}

export interface CompetencyScore {
  code: string;
  name: string;
  level: number;
  earned: number;
  max: number;
  answered: number;
  total: number;
}

export interface LevelGroupScore {
  level: number;
  earned: number;
  max: number;
  questions: number;
  passed: boolean;
}

export type AssessmentResult = 'ASSESSED' | 'INSUFFICIENT_DATA';

export interface GradeOutcome {
  result: AssessmentResult;
  /** Points earned / points available, 0–1. */
  score: number;
  assessedLevel: number | null;
  confidence: number;
  answeredRatio: number;
  competencies: CompetencyScore[];
  levels: LevelGroupScore[];
  perQuestion: { questionId: number; answer: string | null; correct: boolean; points: number; maxPoints: number }[];
}

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Choice questions: one option key is correct. Unanswered = 0 points (the question was shown). */
export function gradeChoice(question: Pick<SnapshotQuestion, 'answerKey' | 'maxPoints'>, answer: string | null): number {
  return answer !== null && answer === question.answerKey ? question.maxPoints : 0;
}

export function gradeAttempt(
  questions: SnapshotQuestion[],
  answers: ReadonlyMap<number, string | null>,
  rules: RubricRules,
): GradeOutcome {
  const perQuestion = questions.map((q) => {
    const answer = answers.get(q.id) ?? null;
    const points = gradeChoice(q, answer);
    return { questionId: q.id, answer, correct: points === q.maxPoints && q.maxPoints > 0, points, maxPoints: q.maxPoints };
  });
  const byId = new Map(perQuestion.map((p) => [p.questionId, p]));

  const competencies = new Map<string, CompetencyScore>();
  const levelGroups = new Map<number, LevelGroupScore>();
  for (const q of questions) {
    const graded = byId.get(q.id)!;
    const c = competencies.get(q.competencyCode)
      ?? { code: q.competencyCode, name: q.competencyName, level: q.level, earned: 0, max: 0, answered: 0, total: 0 };
    c.earned += graded.points;
    c.max += q.maxPoints;
    c.total += 1;
    if (graded.answer !== null) c.answered += 1;
    competencies.set(q.competencyCode, c);

    const g = levelGroups.get(q.level) ?? { level: q.level, earned: 0, max: 0, questions: 0, passed: false };
    g.earned += graded.points;
    g.max += q.maxPoints;
    g.questions += 1;
    levelGroups.set(q.level, g);
  }
  for (const g of levelGroups.values()) {
    g.passed = g.questions >= rules.minQuestionsPerLevel && g.max > 0 && g.earned / g.max >= rules.passRatio;
  }
  const levels = [...levelGroups.values()].sort((a, b) => a.level - b.level);

  const totalMax = questions.reduce((s, q) => s + q.maxPoints, 0);
  const totalEarned = perQuestion.reduce((s, p) => s + p.points, 0);
  const answered = perQuestion.filter((p) => p.answer !== null).length;
  const answeredRatio = questions.length ? answered / questions.length : 0;
  const levelOne = levelGroups.get(1);

  const base = {
    score: totalMax ? round(totalEarned / totalMax, 4) : 0,
    answeredRatio: round(answeredRatio, 4),
    competencies: [...competencies.values()].sort((a, b) => a.level - b.level || a.code.localeCompare(b.code)),
    levels,
    perQuestion,
  };

  if (!questions.length || answeredRatio < rules.minAnsweredRatio || !levelOne || levelOne.questions < rules.minQuestionsPerLevel) {
    return { ...base, result: 'INSUFFICIENT_DATA', assessedLevel: null, confidence: 0 };
  }

  let assessedLevel = 0;
  for (let level = 1; level <= 5; level += 1) {
    if (!levelGroups.get(level)?.passed) break;
    assessedLevel = level;
  }
  return { ...base, result: 'ASSESSED', assessedLevel, confidence: confidenceOf(levels, answeredRatio, questions.length, rules) };
}

/**
 * Coverage (answered share, bank size) times consistency: passing a harder group while failing an
 * easier one makes the placement less certain. [TO BE CALIBRATED] on real attempts.
 */
export function confidenceOf(levels: LevelGroupScore[], answeredRatio: number, questionCount: number, rules: RubricRules): number {
  let inversions = 0;
  for (let i = 0; i < levels.length; i += 1) {
    for (let j = i + 1; j < levels.length; j += 1) {
      if (!levels[i].passed && levels[j].passed) inversions += 1;
    }
  }
  const size = Math.min(1, questionCount / 15);
  const raw = answeredRatio * size * Math.max(0, 1 - 0.15 * inversions);
  return round(Math.min(rules.maxConfidence, Math.max(0, raw)), 3);
}

/** One readable sentence on how the level was decided, from the rubric's own numbers. */
export function levelRuleText(rules: RubricRules): string {
  const pct = Math.round(rules.passRatio * 100);
  return `Đạt Level L khi mỗi nhóm câu hỏi từ Level 1 đến L đạt ít nhất ${pct}% điểm; cần trả lời tối thiểu `
    + `${Math.round(rules.minAnsweredRatio * 100)}% số câu.`;
}

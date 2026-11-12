import { BadRequestException, ConflictException, HttpException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { SkillsService } from '../skills/skills.service';
import { User } from '../users/entities/user.entity';
import { AssessmentService } from './assessment.service';
import { CvScopeService } from './cv-scope.service';
import {
  AssessmentQuestion, QuestionSnapshot, SkillAssessmentAnswer, SkillAssessmentAttempt, SkillCompetency, SkillRubric,
} from './entities/assessment.entity';

const rubric = {
  id: 7, skillId: 5, code: 'csharp-r1', version: 1, status: 'ACTIVE', passRatio: 0.6, minAnsweredRatio: 0.8,
  minQuestionsPerLevel: 3, maxConfidence: 0.9, timeLimitMinutes: 30, maxAttemptsPerDay: 3, skill: { canonicalName: 'C#' },
} as unknown as SkillRubric;

/** 3 questions on Level 1 and 3 on Level 2, key "A". */
const snapshot: QuestionSnapshot[] = [1, 2].flatMap((level) => [1, 2, 3].map((n) => ({
  id: level * 10 + n, type: 'MCQ' as const, competencyCode: `L${level}`, competencyName: `Level ${level}`, level,
  prompt: 'q', codeSnippet: null, options: [{ key: 'A', text: 'a' }, { key: 'B', text: 'b' }], maxPoints: 1, answerKey: 'A',
})));

const attempt = (over: Partial<SkillAssessmentAttempt> = {}): SkillAssessmentAttempt => ({
  id: 'att-1', studentId: 's1', skillId: 5, rubricId: 7, scoringVersion: 'csharp-r1', status: 'IN_PROGRESS', result: null,
  score: null, assessedLevel: null, confidence: null, questionSnapshot: snapshot, breakdown: null,
  startedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), submittedAt: null, gradedAt: null,
  skill: { canonicalName: 'C#' }, ...over,
} as SkillAssessmentAttempt);

describe('AssessmentService', () => {
  let rubrics: { findOne: jest.Mock; find: jest.Mock };
  let attempts: { find: jest.Mock; findOne: jest.Mock };
  let answers: { findBy: jest.Mock };
  let tx: { attempts: Record<string, jest.Mock>; answers: { insert: jest.Mock }; questions: { find: jest.Mock }; rubrics: { findOneByOrFail: jest.Mock } };
  let locked: SkillAssessmentAttempt | null;
  let ai: { post: jest.Mock };
  let skills: { findActive: jest.Mock };
  let txRubrics: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let txCompetencies: { create: jest.Mock; save: jest.Mock };
  let txQuestionsSave: jest.Mock;
  let service: AssessmentService;

  beforeEach(() => {
    locked = attempt();
    rubrics = { findOne: jest.fn().mockResolvedValue(rubric), find: jest.fn().mockResolvedValue([rubric]) };
    attempts = { find: jest.fn().mockResolvedValue([]), findOne: jest.fn(async () => locked) };
    answers = { findBy: jest.fn().mockResolvedValue([]) };
    const queryBuilder = () => {
      const qb = { select: () => qb, where: () => qb, setLock: () => qb, getOne: async () => locked ?? { id: 's1' } };
      return qb;
    };
    tx = {
      attempts: {
        createQueryBuilder: jest.fn(queryBuilder), findOne: jest.fn().mockResolvedValue(null), update: jest.fn(),
        count: jest.fn().mockResolvedValue(0), create: jest.fn((v) => v), save: jest.fn(async (v) => ({ ...v, id: 'att-new' })),
      },
      answers: { insert: jest.fn() },
      questions: { find: jest.fn().mockResolvedValue([]) },
      rubrics: { findOneByOrFail: jest.fn().mockResolvedValue(rubric) },
    };
    ai = { post: jest.fn() };
    skills = { findActive: jest.fn().mockResolvedValue({ id: 9, canonicalName: 'Docker', category: 'Tool' }) };
    txRubrics = { findOne: jest.fn().mockResolvedValue(null), create: jest.fn((v) => v), save: jest.fn(async (v) => ({ ...v, id: 70 })) };
    let nextCompetency = 0;
    txCompetencies = { create: jest.fn((v) => v), save: jest.fn(async (v) => ({ ...v, id: ++nextCompetency })) };
    txQuestionsSave = jest.fn(async (v) => v);
    const em = {
      getRepository: (e: unknown) => {
        if (e === SkillAssessmentAttempt) return tx.attempts;
        if (e === SkillAssessmentAnswer) return tx.answers;
        if (e === AssessmentQuestion) return { ...tx.questions, create: (v: unknown) => v, save: txQuestionsSave };
        if (e === SkillRubric) return { ...tx.rubrics, ...txRubrics };
        if (e === SkillCompetency) return txCompetencies;
        if (e === User) return { createQueryBuilder: queryBuilder };
        throw new Error('unexpected repository');
      },
    } as unknown as EntityManager;
    const ds = { transaction: (fn: (m: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    service = new AssessmentService(
      ds,
      { current: jest.fn() } as unknown as CvScopeService,
      skills as unknown as SkillsService,
      ai as unknown as AiClient,
      rubrics as unknown as Repository<SkillRubric>,
      {} as Repository<AssessmentQuestion>,
      attempts as unknown as Repository<SkillAssessmentAttempt>,
      answers as unknown as Repository<SkillAssessmentAnswer>,
    );
  });

  afterEach(() => { delete process.env.ASSESSMENT_AI_GENERATION; });

  describe('start', () => {
    it('without AI generation, refuses a skill that has no ACTIVE rubric', async () => {
      process.env.ASSESSMENT_AI_GENERATION = 'false';
      rubrics.findOne.mockResolvedValue(null);
      await expect(service.start('s1', 99)).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(ai.post).not.toHaveBeenCalled();
    });

    it('builds an AI_GENERATED rubric for a skill without one, with a lower confidence cap, and keeps keys server-side', async () => {
      rubrics.findOne.mockResolvedValue(null);
      ai.post.mockResolvedValue({
        model: 'assessment-bank@1+assessment-solve@1',
        questions: [1, 1, 1, 2].map((level, i) => ({
          level, competencyCode: `L${level}`, competencyName: `Nhóm ${level}`, type: 'MCQ', prompt: `q${i}`,
          codeSnippet: null, options: ['a', 'b', 'c', 'd'], answer: 'C',
        })),
      });
      tx.questions.find.mockImplementation(async () => (txQuestionsSave.mock.calls[0][0] as AssessmentQuestion[])
        .map((q, i) => ({ ...q, id: 100 + i, competency: { code: 'L1', name: 'Nhóm 1', level: 1 } })));
      locked = attempt({ id: 'att-new', rubric: { origin: 'AI_GENERATED', reviewedAt: null } as SkillRubric });
      const out = await service.start('s1', 9);
      expect(out).toMatchObject({ bankOrigin: 'AI_GENERATED', bankReviewed: false });
      expect((tx.attempts.save.mock.calls[0][0] as SkillAssessmentAttempt).scoringVersion).toBe('ai-skill9-r1');
      expect(ai.post).toHaveBeenCalledWith('/internal/ai/assessment-bank', { skillName: 'Docker', category: 'Tool' }, expect.any(Number));
      expect(txRubrics.save).toHaveBeenCalledWith(expect.objectContaining({
        skillId: 9, version: 1, code: 'ai-skill9-r1', origin: 'AI_GENERATED', status: 'ACTIVE', maxConfidence: 0.6,
      }));
      expect(txCompetencies.save).toHaveBeenCalledTimes(2);
      const saved = txQuestionsSave.mock.calls[0][0] as AssessmentQuestion[];
      expect(saved).toHaveLength(4);
      expect(saved[0]).toMatchObject({ answerKey: 'C', options: [{ key: 'A', text: 'a' }, { key: 'B', text: 'b' }, { key: 'C', text: 'c' }, { key: 'D', text: 'd' }] });
    });

    it('returns the attempt still running instead of opening a second one', async () => {
      tx.attempts.findOne.mockResolvedValue(attempt());
      const out = await service.start('s1', 5);
      expect(tx.attempts.save).not.toHaveBeenCalled();
      expect(out.id).toBe('att-1');
    });

    it('limits attempts per skill per day', async () => {
      tx.attempts.count.mockResolvedValue(3);
      await expect(service.start('s1', 5)).rejects.toBeInstanceOf(HttpException);
      expect(tx.attempts.save).not.toHaveBeenCalled();
    });

    it('freezes the questions with their key server-side and never returns the key', async () => {
      tx.questions.find.mockResolvedValue([{
        id: 11, type: 'MCQ', prompt: 'q', codeSnippet: null, options: [{ key: 'A', text: 'a' }], maxPoints: 1, answerKey: 'A',
        competency: { code: 'L1', name: 'Level 1', level: 1 },
      }]);
      locked = attempt({ id: 'att-new' });
      const out = await service.start('s1', 5);
      const saved = tx.attempts.save.mock.calls[0][0] as SkillAssessmentAttempt;
      expect(saved.questionSnapshot[0]).toMatchObject({ id: 11, answerKey: 'A', level: 1 });
      expect(JSON.stringify(out)).not.toContain('answerKey');
    });
  });

  describe('submit', () => {
    const all = (key: string) => snapshot.map((q) => ({ questionId: q.id, answer: key }));

    it('grades once and stores every answer; level and confidence come from the rubric', async () => {
      await service.submit('s1', 'att-1', all('A'));
      expect(tx.answers.insert.mock.calls[0][0]).toHaveLength(6);
      expect(tx.attempts.update).toHaveBeenCalledWith('att-1', expect.objectContaining({
        status: 'GRADED', result: 'ASSESSED', assessedLevel: 2, score: 1,
      }));
    });

    it('a repeated submit of a graded attempt returns the stored result without grading again', async () => {
      locked = attempt({ status: 'GRADED', result: 'ASSESSED', assessedLevel: 1 });
      const out = await service.submit('s1', 'att-1', all('B'));
      expect(tx.answers.insert).not.toHaveBeenCalled();
      expect(out.assessedLevel).toBe(1);
    });

    it('closes and refuses an expired attempt', async () => {
      locked = attempt({ expiresAt: new Date(Date.now() - 10 * 60_000) });
      await expect(service.submit('s1', 'att-1', all('A'))).rejects.toBeInstanceOf(ConflictException);
      expect(tx.attempts.update).toHaveBeenCalledWith('att-1', { status: 'EXPIRED' });
    });

    it('hides another student\'s attempt as not found', async () => {
      locked = attempt({ studentId: 'other' });
      await expect(service.submit('s1', 'att-1', all('A'))).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.get('s1', 'att-1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects answers to questions outside the attempt', async () => {
      await expect(service.submit('s1', 'att-1', [{ questionId: 999, answer: 'A' }])).rejects.toBeInstanceOf(BadRequestException);
    });

    it('stores INSUFFICIENT_DATA with no level when too little is answered', async () => {
      await service.submit('s1', 'att-1', [{ questionId: 11, answer: 'A' }]);
      expect(tx.attempts.update).toHaveBeenCalledWith('att-1', expect.objectContaining({
        status: 'GRADED', result: 'INSUFFICIENT_DATA', assessedLevel: null,
      }));
    });
  });

  it('current level = latest ASSESSED attempt per skill; older attempts stay in history', async () => {
    const newer = { id: 'a2', skillId: 5, assessedLevel: 3, confidence: 0.8, gradedAt: new Date('2026-11-12') };
    const older = { id: 'a1', skillId: 5, assessedLevel: 1, confidence: 0.6, gradedAt: new Date('2026-11-01') };
    attempts.find.mockResolvedValue([newer, older]);
    const current = await service.currentAssessed('s1', new Date('2026-10-01'));
    expect(current.get(5)).toMatchObject({ level: 3, attemptId: 'a2' });
    expect(attempts.find).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ studentId: 's1', status: 'GRADED', result: 'ASSESSED' }),
    }));
    expect(await service.currentAssessed('s1', null)).toEqual(new Map());
  });

  it('after grading, shows whether each answer was right but not the key', async () => {
    locked = attempt({ status: 'GRADED', result: 'ASSESSED', assessedLevel: 2 });
    answers.findBy.mockResolvedValue([{ questionId: 11, answer: 'B', isCorrect: false }]);
    const out = await service.get('s1', 'att-1');
    expect(out.questions[0]).toMatchObject({ id: 11, yourAnswer: 'B', correct: false });
    expect(JSON.stringify(out)).not.toContain('answerKey');
  });
});

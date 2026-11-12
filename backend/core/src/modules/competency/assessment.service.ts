import {
  BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, MoreThanOrEqual, QueryFailedError, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { SkillsService } from '../skills/skills.service';
import { CvScopeService } from './cv-scope.service';
import { User } from '../users/entities/user.entity';
import { gradeAttempt, levelRuleText, RubricRules } from './domain/assessment-scoring';
import { AssessedFact, resolveSkillLevel } from './domain/skill-level';
import {
  AssessmentQuestion, QuestionSnapshot, SkillAssessmentAnswer, SkillAssessmentAttempt, SkillCompetency, SkillRubric,
} from './entities/assessment.entity';

/** A late submit (network, clock skew) is still accepted for this long after expiry. */
const SUBMIT_GRACE_MS = 2 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Skills without a curated rubric get an AI-generated bank unless ASSESSMENT_AI_GENERATION=false. */
const aiGenerationEnabled = () => process.env.ASSESSMENT_AI_GENERATION !== 'false';
/** Generation makes two LLM calls (write + independent solve). */
const GENERATION_TIMEOUT_MS = 300_000;
/** Rules of an AI-generated bank: same pass rule, lower confidence cap until a person reviews it. */
const AI_RUBRIC = {
  passRatio: 0.6, minAnsweredRatio: 0.8, minQuestionsPerLevel: 3, maxConfidence: 0.6, timeLimitMinutes: 30, maxAttemptsPerDay: 3,
};

/** Question as returned by the AI Service (POST /internal/ai/assessment-bank). */
interface GeneratedQuestion {
  level: number;
  competencyCode: string;
  competencyName: string;
  type: 'MCQ' | 'CODE_READING';
  prompt: string;
  codeSnippet: string | null;
  options: string[];
  answer: string;
}

const isDuplicateKey = (e: unknown) =>
  e instanceof QueryFailedError && (e.driverError as { code?: string } | undefined)?.code === 'ER_DUP_ENTRY';

const rulesOf = (r: SkillRubric): RubricRules => ({
  passRatio: r.passRatio, minAnsweredRatio: r.minAnsweredRatio,
  minQuestionsPerLevel: r.minQuestionsPerLevel, maxConfidence: r.maxConfidence,
});

/**
 * Skill assessment (competency module). Core grades choice questions against the rubric's answer key;
 * no LLM decides a score. Attempts are history: grading writes once, a new attempt never edits an old one.
 * Every read and write is scoped to the signed-in student; another student's attempt is reported as missing.
 */
@Injectable()
export class AssessmentService {
  constructor(
    private readonly ds: DataSource,
    private readonly scope: CvScopeService,
    private readonly skills: SkillsService,
    private readonly ai: AiClient,
    @InjectRepository(SkillRubric) private readonly rubrics: Repository<SkillRubric>,
    @InjectRepository(AssessmentQuestion) private readonly questions: Repository<AssessmentQuestion>,
    @InjectRepository(SkillAssessmentAttempt) private readonly attempts: Repository<SkillAssessmentAttempt>,
    @InjectRepository(SkillAssessmentAnswer) private readonly answers: Repository<SkillAssessmentAnswer>,
  ) {}

  /** Skills that already have an ACTIVE rubric (curated or generated): skillId -> name. */
  async assessableSkills(): Promise<Map<number, string>> {
    const rows = await this.rubrics.find({ where: { status: 'ACTIVE' }, relations: { skill: true } });
    return new Map(rows.map((r) => [r.skillId, r.skill.canonicalName]));
  }

  /**
   * Whether a skill can be assessed now. With AI generation on, every active skill can: a bank is
   * built on the first attempt. Without it, only skills with a rubric.
   */
  async availability(): Promise<(skillId: number) => boolean> {
    if (aiGenerationEnabled()) return () => true;
    const withRubric = await this.assessableSkills();
    return (skillId) => withRubric.has(skillId);
  }

  /**
   * skillId -> latest graded attempt whose result is ASSESSED, graded since `since` (the current CV).
   * INSUFFICIENT_DATA never sets a level; attempts on an earlier CV stay in history but do not count.
   */
  async currentAssessed(studentId: string, since: Date | null): Promise<Map<number, AssessedFact>> {
    if (!since) return new Map();
    const rows = await this.attempts.find({
      where: { studentId, status: 'GRADED', result: 'ASSESSED', gradedAt: MoreThanOrEqual(since) },
      select: ['id', 'skillId', 'assessedLevel', 'confidence', 'gradedAt'],
      order: { gradedAt: 'DESC' },
    });
    const out = new Map<number, AssessedFact>();
    for (const r of rows) {
      if (out.has(r.skillId) || r.assessedLevel === null || !r.gradedAt) continue;
      out.set(r.skillId, { level: r.assessedLevel, confidence: r.confidence, gradedAt: r.gradedAt, attemptId: r.id });
    }
    return out;
  }

  /** GET /students/me/skill-levels: only the skills of the current CV, with declared and assessed facts kept apart. */
  async skillLevels(studentId: string) {
    const scope = await this.scope.current(studentId);
    const [assessed, canAssess] = await Promise.all([this.currentAssessed(studentId, scope.since), this.availability()]);
    return {
      cvVersionId: scope.cvVersionId,
      skills: [...scope.skills].map(([skillId, fact]) => ({
        skillId,
        skillName: fact.skillName,
        level: resolveSkillLevel(fact, assessed.get(skillId)),
        assessmentAvailable: canAssess(skillId),
      })),
    };
  }

  /** Starts an attempt, or returns the one still running for this skill. */
  async start(studentId: string, skillId: number) {
    const rubric = (await this.activeRubric(skillId)) ?? (await this.generateRubric(skillId));

    const attemptId = await this.ds.transaction(async (em) => {
      await this.lockStudent(em, studentId); // serialises concurrent starts of one student
      const repo = em.getRepository(SkillAssessmentAttempt);
      const running = await repo.findOne({ where: { studentId, skillId, status: 'IN_PROGRESS' }, order: { startedAt: 'DESC' } });
      if (running && running.expiresAt.getTime() > Date.now()) return running.id;
      if (running) await repo.update(running.id, { status: 'EXPIRED' });

      const today = await repo.count({ where: { studentId, skillId, startedAt: MoreThanOrEqual(new Date(Date.now() - DAY_MS)) } });
      if (today >= rubric.maxAttemptsPerDay) {
        throw new HttpException(`At most ${rubric.maxAttemptsPerDay} attempts per skill per day`, HttpStatus.TOO_MANY_REQUESTS);
      }
      const questions = await em.getRepository(AssessmentQuestion).find({
        where: { rubricId: rubric.id, status: 'ACTIVE' }, relations: { competency: true }, order: { displayOrder: 'ASC' },
      });
      if (!questions.length) throw new UnprocessableEntityException('No assessment is available for this skill yet');
      const snapshot: QuestionSnapshot[] = questions.map((q) => ({
        id: q.id, type: q.type, competencyCode: q.competency.code, competencyName: q.competency.name, level: q.competency.level,
        prompt: q.prompt, codeSnippet: q.codeSnippet, options: q.options, maxPoints: q.maxPoints, answerKey: q.answerKey,
      }));
      const saved = await repo.save(repo.create({
        studentId, skillId, rubricId: rubric.id, scoringVersion: rubric.code, status: 'IN_PROGRESS',
        result: null, score: null, assessedLevel: null, confidence: null, questionSnapshot: snapshot, breakdown: null,
        expiresAt: new Date(Date.now() + rubric.timeLimitMinutes * 60_000), submittedAt: null, gradedAt: null,
      }));
      return saved.id;
    });
    return this.get(studentId, attemptId);
  }

  async get(studentId: string, attemptId: string) {
    const attempt = await this.owned(studentId, attemptId);
    const answers = attempt.status === 'GRADED' ? await this.answers.findBy({ attemptId }) : [];
    return this.view(attempt, answers);
  }

  async history(studentId: string, skillId?: number) {
    const rows = await this.attempts.find({
      where: { studentId, ...(skillId ? { skillId } : {}) },
      relations: { skill: true },
      order: { startedAt: 'DESC' },
      take: 50,
    });
    return rows.map((a) => ({
      id: a.id, skillId: a.skillId, skillName: a.skill.canonicalName, status: this.statusOf(a), result: a.result,
      score: a.score, assessedLevel: a.assessedLevel, confidence: a.confidence, scoringVersion: a.scoringVersion,
      startedAt: a.startedAt, gradedAt: a.gradedAt,
    }));
  }

  /**
   * Grades once. A repeated submit of a graded attempt returns the stored result (idempotent);
   * an expired attempt is closed and refused.
   */
  async submit(studentId: string, attemptId: string, submitted: { questionId: number; answer?: string | null }[]) {
    const outcome = await this.ds.transaction(async (em) => {
      const repo = em.getRepository(SkillAssessmentAttempt);
      const attempt = await repo.createQueryBuilder('a').where('a.id = :attemptId', { attemptId })
        .setLock('pessimistic_write').getOne();
      if (!attempt || attempt.studentId !== studentId) throw new NotFoundException('Assessment not found');
      if (attempt.status === 'GRADED') return 'GRADED' as const;
      if (attempt.status === 'EXPIRED' || Date.now() > attempt.expiresAt.getTime() + SUBMIT_GRACE_MS) {
        await repo.update(attempt.id, { status: 'EXPIRED' });
        return 'EXPIRED' as const;
      }

      const known = new Set(attempt.questionSnapshot.map((q) => q.id));
      const given = new Map<number, string | null>();
      for (const a of submitted) {
        if (!known.has(a.questionId)) throw new BadRequestException('Answer to a question that is not in this assessment');
        if (given.has(a.questionId)) throw new BadRequestException('Question answered twice');
        given.set(a.questionId, a.answer ?? null);
      }
      const rubric = await em.getRepository(SkillRubric).findOneByOrFail({ id: attempt.rubricId });
      const rules = rulesOf(rubric);
      const graded = gradeAttempt(attempt.questionSnapshot, given, rules);

      await em.getRepository(SkillAssessmentAnswer).insert(graded.perQuestion.map((p) => ({
        attemptId: attempt.id, questionId: p.questionId, answer: p.answer, pointsAwarded: p.points, maxPoints: p.maxPoints, isCorrect: p.correct,
      })));
      const now = new Date();
      await repo.update(attempt.id, {
        status: 'GRADED', result: graded.result, score: graded.score, assessedLevel: graded.assessedLevel,
        confidence: graded.confidence, submittedAt: now, gradedAt: now,
        breakdown: {
          answeredRatio: graded.answeredRatio, competencies: graded.competencies, levels: graded.levels, levelRule: levelRuleText(rules),
        },
      });
      return 'GRADED' as const;
    });
    if (outcome === 'EXPIRED') throw new ConflictException('This assessment has expired; start a new one');
    return this.get(studentId, attemptId);
  }

  private activeRubric(skillId: number) {
    return this.rubrics.findOne({ where: { skillId, status: 'ACTIVE' }, order: { version: 'DESC' } });
  }

  /**
   * First attempt on a skill without a rubric: ask the AI Service for a bank (keys cross-checked there),
   * store it as an AI_GENERATED rubric shared by every student. A concurrent generation for the same
   * skill loses on the unique (skill_id, version) key and uses the winner's rubric.
   */
  private async generateRubric(skillId: number): Promise<SkillRubric> {
    if (!aiGenerationEnabled()) throw new UnprocessableEntityException('No assessment is available for this skill yet');
    const skill = await this.skills.findActive(skillId);
    if (!skill) throw new NotFoundException('Unknown skill');
    const bank = await this.ai.post<{ questions: GeneratedQuestion[]; model: string }>(
      '/internal/ai/assessment-bank', { skillName: skill.canonicalName, category: skill.category }, GENERATION_TIMEOUT_MS,
    );
    try {
      return await this.ds.transaction(async (em) => {
        const rubrics = em.getRepository(SkillRubric);
        const last = await rubrics.findOne({ where: { skillId }, order: { version: 'DESC' } });
        const version = (last?.version ?? 0) + 1;
        const rubric = await rubrics.save(rubrics.create({
          skillId, code: `ai-skill${skillId}-r${version}`, version, status: 'ACTIVE', origin: 'AI_GENERATED',
          generatedBy: bank.model.slice(0, 80), reviewedAt: null, ...AI_RUBRIC,
        }));
        const competencies = em.getRepository(SkillCompetency);
        const byCode = new Map<string, SkillCompetency>();
        for (const q of bank.questions) {
          if (byCode.has(q.competencyCode)) continue;
          byCode.set(q.competencyCode, await competencies.save(competencies.create({
            rubricId: rubric.id, code: q.competencyCode, name: q.competencyName, level: q.level,
          })));
        }
        const questions = em.getRepository(AssessmentQuestion);
        await questions.save(bank.questions.map((q, i) => questions.create({
          rubricId: rubric.id, competencyId: byCode.get(q.competencyCode)!.id, type: q.type, prompt: q.prompt,
          codeSnippet: q.codeSnippet, options: q.options.map((text, k) => ({ key: 'ABCD'[k], text })),
          answerKey: q.answer, maxPoints: 1, displayOrder: i + 1, status: 'ACTIVE',
        })));
        return rubric;
      });
    } catch (e) {
      const winner = isDuplicateKey(e) ? await this.activeRubric(skillId) : null;
      if (!winner) throw e;
      return winner;
    }
  }

  private async owned(studentId: string, attemptId: string) {
    const attempt = await this.attempts.findOne({ where: { id: attemptId }, relations: { skill: true, rubric: true } });
    // Another student's attempt is reported as missing, not forbidden, so ids cannot be probed.
    if (!attempt || attempt.studentId !== studentId) throw new NotFoundException('Assessment not found');
    return attempt;
  }

  private async lockStudent(em: EntityManager, studentId: string) {
    const account = await em.getRepository(User).createQueryBuilder('user')
      .select('user.id').where('user.id = :studentId', { studentId })
      .setLock('pessimistic_write').getOne();
    if (!account) throw new NotFoundException('Student account not found');
  }

  /** An IN_PROGRESS attempt past its deadline reads as EXPIRED even before anyone closes it. */
  private statusOf(a: SkillAssessmentAttempt) {
    return a.status === 'IN_PROGRESS' && Date.now() > a.expiresAt.getTime() + SUBMIT_GRACE_MS ? 'EXPIRED' : a.status;
  }

  /** The answer key never leaves the server; after grading only "correct or not" is shown per question. */
  private view(a: SkillAssessmentAttempt, answers: SkillAssessmentAnswer[]) {
    const byQuestion = new Map(answers.map((x) => [x.questionId, x]));
    const status = this.statusOf(a);
    return {
      id: a.id,
      skillId: a.skillId,
      skillName: a.skill.canonicalName,
      status,
      scoringVersion: a.scoringVersion,
      /** AI_GENERATED banks are cross-checked by a second model pass but not reviewed by a person yet. */
      bankOrigin: a.rubric?.origin ?? 'CURATED',
      bankReviewed: a.rubric ? a.rubric.origin === 'CURATED' || a.rubric.reviewedAt !== null : true,
      startedAt: a.startedAt,
      expiresAt: a.expiresAt,
      gradedAt: a.gradedAt,
      result: a.result,
      score: a.score,
      assessedLevel: a.assessedLevel,
      confidence: a.confidence,
      breakdown: a.breakdown,
      questions: a.questionSnapshot.map((q) => {
        const answer = byQuestion.get(q.id);
        return {
          id: q.id, type: q.type, competencyCode: q.competencyCode, competencyName: q.competencyName, level: q.level,
          prompt: q.prompt, codeSnippet: q.codeSnippet, options: q.options, maxPoints: q.maxPoints,
          ...(status === 'GRADED' ? { yourAnswer: answer?.answer ?? null, correct: answer?.isCorrect ?? false } : {}),
        };
      }),
    };
  }
}

import {
  BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, MoreThanOrEqual, QueryFailedError, Repository } from 'typeorm';
import { SkillsService } from '../../skills/skills.service';
import { AiJobsService } from '../ai-processing/ai-jobs.service';
import { CvScopeService } from '../cv-scope/cv-scope.service';
import { User } from '../../users/entities/user.entity';
import { gradeAttempt, levelRuleText, RubricRules } from '../domain/assessment-scoring';
import { AssessedFact, resolveSkillLevel } from '../domain/skill-level';
import {
  AssessmentQuestion, QuestionSnapshot, SkillAssessmentAnswer, SkillAssessmentAttempt, SkillCompetency, SkillRubric,
} from '../entities/assessment.entity';

/** A late submit (network, clock skew) is still accepted for this long after expiry. */
const SUBMIT_GRACE_MS = 2 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Skills without a curated rubric get an AI-generated bank unless ASSESSMENT_AI_GENERATION=false. */
const aiGenerationEnabled = () => process.env.ASSESSMENT_AI_GENERATION !== 'false';
/** Rules of an AI-generated bank: same pass rule, lower confidence cap until a person reviews it. */
const AI_RUBRIC = {
  passRatio: 0.6, minAnsweredRatio: 0.8, minQuestionsPerLevel: 3, maxConfidence: 0.6, timeLimitMinutes: 30, maxAttemptsPerDay: 3,
};

/** Question as returned by the AI Service (event `assessment.bank.generated`). */
export interface GeneratedQuestion {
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
    private readonly aiJobs: AiJobsService,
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

  /**
   * Levels shown as verified on the public profile: the latest graded attempt per skill, kept only when it reached
   * Level 1+ and its bank was written by people (CURATED) or reviewed by an admin (VERIFIED_HIRING_PLAN §6).
   */
  async verifiedSkills(studentId: string): Promise<{ skillId: number; name: string; level: number; verifiedAt: Date }[]> {
    const rows: { skillId: number; name: string; level: number; gradedAt: Date; trusted: number }[] = await this.ds.query(
      `SELECT a.skill_id AS skillId, s.canonical_name AS name, a.assessed_level AS level, a.graded_at AS gradedAt,
              (r.origin = 'CURATED' OR r.reviewed_at IS NOT NULL) AS trusted
         FROM skill_assessment_attempts a
         JOIN skill_rubrics r ON r.id = a.rubric_id
         JOIN skills s ON s.id = a.skill_id
        WHERE a.student_id = ? AND a.status = 'GRADED' AND a.result = 'ASSESSED' AND a.graded_at IS NOT NULL
        ORDER BY a.graded_at DESC`, [studentId]);
    const latest = new Map<number, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.skillId)) latest.set(r.skillId, r);
    return [...latest.values()]
      .filter((r) => Number(r.trusted) === 1 && Number(r.level) >= 1)
      .map((r) => ({ skillId: Number(r.skillId), name: r.name, level: Number(r.level), verifiedAt: r.gradedAt }))
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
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

  /**
   * Starts an attempt, or returns the one still running for this skill. A skill without a rubric gets an
   * AI-generated bank in the background first (CV_PIPELINE_PLAN P3): the answer is then `PREPARING` and the
   * client calls again a few seconds later.
   */
  async start(studentId: string, skillId: number) {
    const rubric = await this.activeRubric(skillId);
    if (!rubric) {
      // A generated bank of a review-required industry waits for Admin (MASTER PROMPT ADDENDUM §13): never a second one.
      if (await this.bankAwaitingReview(skillId)) return { status: 'PENDING_REVIEW' as const };
      return this.requestBank(skillId, studentId);
    }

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

  private async bankAwaitingReview(skillId: number) {
    return (await this.rubrics.count({ where: { skillId, status: 'DRAFT', origin: 'AI_GENERATED' } })) > 0;
  }

  /** Industry policy (table industries, migration 0031): AI content of e.g. health, law, finance needs a reviewer. */
  private async requiresReview(skillId: number): Promise<boolean> {
    const [row] = await this.ds.query(
      `SELECT i.requires_content_review AS r FROM skills s JOIN industries i ON i.name = s.sector WHERE s.id = ?`, [skillId]);
    return Boolean(Number(row?.r ?? 0));
  }

  /** Asks the AI Service for a bank (keys cross-checked there); a recent failure is reported, not retried at once. */
  private async requestBank(skillId: number, studentId: string | null): Promise<{ status: 'PREPARING'; jobId: string }> {
    if (!aiGenerationEnabled()) throw new UnprocessableEntityException('No assessment is available for this skill yet');
    const skill = await this.skills.findActive(skillId);
    if (!skill) throw new NotFoundException('Unknown skill');
    const state = await this.aiJobs.request('ASSESSMENT_BANK', String(skillId), 'assessment.bank.requested',
      { skillId, skillName: skill.canonicalName, category: skill.category }, studentId);
    if (state.status === 'FAILED') throw new ServiceUnavailableException(state.error);
    return state;
  }

  /**
   * Pre-warm (P3): banks for skills of a newly parsed CV, so the first attempt does not wait. At most `limit`
   * new requests per CV to spare the LLM quota; skills with a rubric or a pending job are skipped.
   */
  async prewarmBanks(skillIds: number[], limit: number): Promise<number> {
    if (!aiGenerationEnabled() || limit <= 0) return 0;
    let requested = 0;
    for (const skillId of skillIds) {
      if (requested >= limit) break;
      if (await this.activeRubric(skillId)) continue;
      if (await this.bankAwaitingReview(skillId)) continue;
      if (await this.aiJobs.isPending('ASSESSMENT_BANK', String(skillId))) continue;
      try {
        if ((await this.requestBank(skillId, null)).status === 'PREPARING') requested++;
      } catch {
        // unknown skill or a recent failure: nothing to pre-warm
      }
    }
    return requested;
  }

  /** Event `assessment.bank.generated`: store the bank as an AI_GENERATED rubric shared by every student. */
  async onBankGenerated(e: { jobId: string; skillId: number; model: string; questions: GeneratedQuestion[] }) {
    if (!(await this.activeRubric(e.skillId)) && !(await this.bankAwaitingReview(e.skillId))) {
      await this.storeGeneratedBank(e.skillId, e.questions, e.model, (await this.requiresReview(e.skillId)) ? 'DRAFT' : 'ACTIVE');
    }
    await this.aiJobs.complete(e.jobId);
  }

  /**
   * A concurrent store for the same skill loses on the unique (skill_id, version) key and keeps the winner's rubric.
   */
  private async storeGeneratedBank(
    skillId: number, generated: GeneratedQuestion[], model: string, status: 'ACTIVE' | 'DRAFT' = 'ACTIVE',
  ): Promise<SkillRubric> {
    try {
      return await this.ds.transaction(async (em) => {
        const rubrics = em.getRepository(SkillRubric);
        const last = await rubrics.findOne({ where: { skillId }, order: { version: 'DESC' } });
        const version = (last?.version ?? 0) + 1;
        const rubric = await rubrics.save(rubrics.create({
          skillId, code: `ai-skill${skillId}-r${version}`, version, status, origin: 'AI_GENERATED',
          generatedBy: model.slice(0, 80), reviewedAt: null, ...AI_RUBRIC,
        }));
        const competencies = em.getRepository(SkillCompetency);
        const byCode = new Map<string, SkillCompetency>();
        for (const q of generated) {
          if (byCode.has(q.competencyCode)) continue;
          byCode.set(q.competencyCode, await competencies.save(competencies.create({
            rubricId: rubric.id, code: q.competencyCode, name: q.competencyName, level: q.level,
          })));
        }
        const questions = em.getRepository(AssessmentQuestion);
        await questions.save(generated.map((q, i) => questions.create({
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

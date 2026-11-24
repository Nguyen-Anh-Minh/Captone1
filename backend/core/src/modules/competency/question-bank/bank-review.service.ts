import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AssessmentQuestion, SkillCompetency, SkillRubric } from '../entities/assessment.entity';

/**
 * Admin review of AI-generated question banks. A level from an unreviewed bank counts as ASSESSED_UNREVIEWED in OKF
 * (confidence 0.8); approving sets reviewed_at so later matches treat it as a verified level.
 */
@Injectable()
export class BankReviewService {
  constructor(
    @InjectRepository(SkillRubric) private readonly rubrics: Repository<SkillRubric>,
    @InjectRepository(SkillCompetency) private readonly competencies: Repository<SkillCompetency>,
    @InjectRepository(AssessmentQuestion) private readonly questions: Repository<AssessmentQuestion>,
  ) {}

  async pending() {
    const rows = await this.rubrics.find({
      where: { origin: 'AI_GENERATED', reviewedAt: IsNull(), status: 'ACTIVE' }, relations: { skill: true }, order: { id: 'DESC' },
    });
    return rows.map((r) => ({ id: r.id, skill: r.skill?.canonicalName ?? '', code: r.code, version: r.version, generatedBy: r.generatedBy }));
  }

  /** Questions with answer keys: admin only. */
  async detail(id: number) {
    const rubric = await this.rubrics.findOne({ where: { id }, relations: { skill: true } });
    if (!rubric) throw new NotFoundException();
    const qs = await this.questions.find({ where: { rubricId: id }, relations: { competency: true }, order: { displayOrder: 'ASC' } });
    return {
      id: rubric.id, skill: rubric.skill?.canonicalName ?? '', status: rubric.status, origin: rubric.origin, reviewedAt: rubric.reviewedAt,
      questions: qs.map((q) => ({
        id: q.id, level: q.competency?.level ?? null, competency: q.competency?.name ?? '', type: q.type, prompt: q.prompt,
        codeSnippet: q.codeSnippet, options: q.options, answerKey: q.answerKey, status: q.status,
      })),
    };
  }

  async approve(id: number) {
    const rubric = await this.find(id);
    if (rubric.status !== 'ACTIVE') throw new ConflictException('Chỉ duyệt bộ câu đang dùng.');
    await this.rubrics.update({ id }, { reviewedAt: new Date() });
    return { id, reviewed: true };
  }

  /** Students can no longer start this bank; past attempts keep their frozen snapshot. */
  async retire(id: number) {
    await this.find(id);
    await this.rubrics.update({ id }, { status: 'RETIRED' });
    return { id, status: 'RETIRED' };
  }

  private async find(id: number) {
    const rubric = await this.rubrics.findOneBy({ id });
    if (!rubric) throw new NotFoundException();
    return rubric;
  }
}

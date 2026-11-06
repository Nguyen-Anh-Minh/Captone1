import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { findGaps, guidanceFor, orderGaps, weekPlan } from './domain/skill-gap';
import { ALL_JOBS_KEY, RoadmapItemStatus, SkillRoadmap, SkillRoadmapItem } from './entities/skill-roadmap.entity';

const ITEMS_WITH_SKILL = { items: { skill: true } } as const;

const isDuplicateKey = (e: unknown) =>
  e instanceof QueryFailedError && (e.driverError as { code?: string } | undefined)?.code === 'ER_DUP_ENTRY';

/**
 * ST-12 learning roadmap. Gaps come from Core data (job skills vs the student's declared skills)
 * until BE-3's AI skill-gap service exists; the stored roadmap keeps each item's progress.
 */
@Injectable()
export class CompetencyService {
  constructor(
    private readonly ds: DataSource,
    private readonly jobs: JobsService,
    private readonly profiles: ProfileService,
    @InjectRepository(SkillRoadmap) private readonly roadmaps: Repository<SkillRoadmap>,
    @InjectRepository(SkillRoadmapItem) private readonly items: Repository<SkillRoadmapItem>,
  ) {}

  /** The roadmap for a target job (or all open jobs), built on first request. */
  async mine(studentId: string, jobId?: string) {
    const existing = await this.find(studentId, jobId);
    if (existing) return this.view(existing);
    try {
      return this.view(await this.build(studentId, jobId, null));
    } catch (e) {
      // Two first requests at once: the other one created it.
      const created = isDuplicateKey(e) ? await this.find(studentId, jobId) : null;
      if (!created) throw e;
      return this.view(created);
    }
  }

  /** Recomputes the gaps (e.g. after the student adds skills). Progress of kept skills is preserved. */
  async refresh(studentId: string, jobId?: string) {
    return this.view(await this.build(studentId, jobId, await this.find(studentId, jobId)));
  }

  async updateItem(studentId: string, itemId: string, status: RoadmapItemStatus) {
    const item = await this.items.findOne({ where: { id: itemId }, relations: { roadmap: true } });
    // Another student's item is reported as missing, not forbidden, so ids cannot be probed.
    if (!item || item.roadmap.studentId !== studentId) throw new NotFoundException('Roadmap item not found');
    await this.items.update(item.id, { status, completedAt: status === 'COMPLETED' ? item.completedAt ?? new Date() : null });
    return this.view(await this.roadmaps.findOneOrFail({ where: { id: item.roadmapId }, relations: ITEMS_WITH_SKILL }));
  }

  private find(studentId: string, jobId?: string) {
    return this.roadmaps.findOne({ where: { studentId, targetKey: jobId ?? ALL_JOBS_KEY }, relations: ITEMS_WITH_SKILL });
  }

  private async build(studentId: string, jobId: string | undefined, existing: SkillRoadmap | null) {
    const job = jobId ? await this.jobs.detail(jobId) : null; // 404 unless the job is open
    const [requirements, levels] = await Promise.all([
      this.jobs.openJobSkillRequirements(jobId),
      this.profiles.skillLevels(studentId),
    ]);
    const planned = orderGaps(findGaps(requirements, levels));
    const previous = new Map((existing?.items ?? []).map((i) => [i.skillId, i]));
    const plannedIds = new Set(planned.map((p) => p.skillId));
    // Finished skills stay visible as progress even when they are no longer a gap.
    const finished = (existing?.items ?? []).filter((i) => i.status === 'COMPLETED' && !plannedIds.has(i.skillId));

    const roadmapId = await this.ds.transaction(async (em) => {
      const roadmaps = em.getRepository(SkillRoadmap);
      const title = job ? `Lộ trình cho ${job.title}` : 'Lộ trình theo các việc làm đang mở';
      const roadmap = existing
        ? await roadmaps.save({ ...existing, items: undefined, title })
        : await roadmaps.save(roadmaps.create({ studentId, jobId: jobId ?? null, targetKey: jobId ?? ALL_JOBS_KEY, title }));
      const itemRepo = em.getRepository(SkillRoadmapItem);
      await itemRepo.delete({ roadmapId: roadmap.id });
      const rows = [
        ...planned.map((p) => {
          const prev = previous.get(p.skillId);
          return {
            roadmapId: roadmap.id, skillId: p.skillId, priority: p.priority, displayOrder: p.displayOrder,
            currentLevel: p.currentLevel, targetLevel: p.targetLevel, demandCount: p.demandCount,
            estimatedHours: p.estimatedHours.toFixed(2), learningGuidance: guidanceFor(p),
            status: prev?.status ?? 'NOT_STARTED', completedAt: prev?.completedAt ?? null,
          };
        }),
        ...finished.map((f, i) => ({
          roadmapId: roadmap.id, skillId: f.skillId, priority: f.priority, displayOrder: planned.length + i + 1,
          currentLevel: levels.get(f.skillId) ?? f.currentLevel, targetLevel: f.targetLevel, demandCount: f.demandCount,
          estimatedHours: f.estimatedHours, learningGuidance: f.learningGuidance, status: f.status, completedAt: f.completedAt,
        })),
      ];
      if (rows.length) await itemRepo.insert(rows);
      return roadmap.id;
    });
    return this.roadmaps.findOneOrFail({ where: { id: roadmapId }, relations: ITEMS_WITH_SKILL });
  }

  private view(roadmap: SkillRoadmap) {
    const items = [...roadmap.items].sort((a, b) => a.displayOrder - b.displayOrder);
    const weeks = weekPlan(items.map((i) => Number(i.estimatedHours ?? 0)));
    const completed = items.filter((i) => i.status === 'COMPLETED').length;
    return {
      id: roadmap.id,
      title: roadmap.title,
      jobId: roadmap.jobId,
      createdAt: roadmap.createdAt,
      updatedAt: roadmap.updatedAt,
      /** Where the gaps come from; becomes the AI model version once BE-3 provides them. */
      source: 'CORE_SKILL_GAP',
      progress: { completed, total: items.length, percent: items.length ? Math.round((completed / items.length) * 100) : 0 },
      totalWeeks: weeks.length ? weeks[weeks.length - 1].weekTo : 0,
      items: items.map((i, k) => ({
        id: i.id,
        skillId: i.skillId,
        skillName: i.skill.canonicalName,
        priority: i.priority,
        displayOrder: i.displayOrder,
        currentLevel: i.currentLevel,
        targetLevel: i.targetLevel,
        demandCount: i.demandCount,
        estimatedHours: i.estimatedHours == null ? null : Number(i.estimatedHours),
        weekFrom: weeks[k].weekFrom,
        weekTo: weeks[k].weekTo,
        learningGuidance: i.learningGuidance,
        status: i.status,
        completedAt: i.completedAt,
      })),
    };
  }
}

import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { type AiMatchSummary, matchExplanation } from '../../infrastructure/ai-client/match-summary';
import { ApplicationsService } from '../applications/applications.service';
import { JobsService } from '../jobs/jobs.service';
import { KnowledgeService } from '../knowledge/knowledge.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';
import { AnalyzeJobDto } from './dto/talent.dto';
import { InvitationStatus, TalentInvitation } from './entities/talent-invitation.entity';
import { canRespond, canRevealIdentity, talentAlias, talentRef } from './domain/talent-policy';

interface AiTalentResult extends AiMatchSummary {
  ref: string; factors: unknown[]; criteria?: unknown[]; limitations?: string[];
}

const TALENT_TIMEOUT_MS = 30_000;
const ANALYZE_TIMEOUT_MS = 60_000;

interface AiKeywordSearch {
  recognised: boolean;
  resolved: { skills: string[]; nodes: { name: string; kind: string; industry: string }[] };
  groups: Record<'DIRECT' | 'RELATED' | 'TRANSFERABLE' | 'INSUFFICIENT', { ref: string; matched: string[]; related: string[]; transferable: string[] }[]>;
}

/** Employer talent search, invitations and AI job-description analysis (VERIFIED_HIRING_PLAN §5). */
@Injectable()
export class TalentService {
  private readonly log = new Logger(TalentService.name);

  constructor(
    @InjectRepository(TalentInvitation) private readonly invitations: Repository<TalentInvitation>,
    private readonly jobs: JobsService,
    private readonly profiles: ProfileService,
    private readonly applications: ApplicationsService,
    private readonly notifications: NotificationsService,
    private readonly users: UsersService,
    private readonly ai: AiClient,
    @Optional() private readonly knowledge?: KnowledgeService,
  ) {}

  /** Students who opted in, ranked by OKF for one of the employer's jobs. Anonymous unless they engaged. */
  async search(hrUserId: string, jobId: string) {
    await this.jobs.findOwned(hrUserId, jobId);
    const pool = await this.profiles.discoverable();
    if (!pool.length) return { jobId, items: [], insufficientData: [] };
    const byRef = new Map(pool.map((p) => [talentRef(p.studentId, jobId), p.studentId]));
    const res = await this.ai.post<{ results: AiTalentResult[]; insufficientData?: AiTalentResult[] }>('/internal/ai/talent', {
      jobId, candidates: pool.map((p) => ({ ref: talentRef(p.studentId, jobId), cvVersionId: p.cvVersionId })),
    }, TALENT_TIMEOUT_MS);
    const ids = [...byRef.values()];
    const [applied, invites] = await Promise.all([
      this.applications.applicantIds(jobId),
      this.invitations.findBy({ jobId, studentId: In(ids) }),
    ]);
    const inviteOf = new Map<string, InvitationStatus>(invites.map((i) => [i.studentId, i.status]));
    const known = res.results.filter((r) => byRef.has(r.ref));
    const unranked = (res.insufficientData ?? []).filter((r) => byRef.has(r.ref));
    const revealed = [...known, ...unranked].map((r) => byRef.get(r.ref) as string)
      .filter((id) => canRevealIdentity(inviteOf.get(id) ?? null, applied.has(id)));
    const userOf = new Map((await this.users.findSummaries(revealed)).map((u) => [u.id, u]));
    const toItem = (r: AiTalentResult) => {
      const studentId = byRef.get(r.ref) as string;
      const invitation = inviteOf.get(studentId) ?? null;
      const isApplicant = applied.has(studentId);
      const user = userOf.get(studentId);
      return {
        ref: r.ref, alias: talentAlias(r.ref), score: r.displayScore ?? Math.round((r.okfScore ?? 0) * 100),
        confidence: r.confidence, matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, factors: r.factors,
        criteria: r.criteria ?? [], limitations: r.limitations ?? [], okfVersion: r.okfVersion, ...matchExplanation(r),
        invitation, applied: isApplicant,
        identity: user ? { fullName: user.fullName, email: user.email } : null,
      };
    };
    // Candidates with too little CV evidence are shown apart, unranked (never dropped, never pushed down by a gap).
    return { jobId, items: known.map(toItem), insufficientData: unranked.map(toItem) };
  }

  /**
   * HR keyword search across industries (MASTER PROMPT ADDENDUM §10): opted-in students grouped by how their CV skills
   * relate to the term through the career taxonomy — direct, related specialization, transferable, not enough data.
   * Anonymous (ADR-0005); a group is not a verdict on any job: choosing a job ranks them by its real requirements.
   * A term the taxonomy does not know is queued for Admin (knowledge proposal).
   */
  async keywordSearch(hrUserId: string, query: string) {
    const q = query.trim();
    const pool = await this.profiles.discoverable();
    const salt = `kw:${hrUserId}`;
    const res = await this.ai.post<AiKeywordSearch>('/internal/ai/talent/search', {
      query: q, candidates: pool.map((p) => ({ ref: talentRef(p.studentId, salt), cvVersionId: p.cvVersionId })),
    }, TALENT_TIMEOUT_MS);
    if (!res.recognised && this.knowledge) {
      await this.knowledge.recordUnknownTerms([q], 'HR_SEARCH', 'Tìm ứng viên').catch(() => 0);
    }
    const known = new Set(pool.map((p) => talentRef(p.studentId, salt)));
    const groups = Object.fromEntries(Object.entries(res.groups).map(([g, items]) => [
      g, items.filter((i) => known.has(i.ref)).map((i) => ({ ...i, alias: talentAlias(i.ref) })),
    ]));
    return { query: q, recognised: res.recognised, resolved: res.resolved, groups, poolSize: pool.length };
  }

  /**
   * "AI xếp hạng ứng viên": applicants of one job ranked by OKF on the CV they applied with (same MatchingService
   * result as the student sees). Decision support only — nobody is hidden or rejected by the score; candidates whose
   * CV gives too little evidence are listed apart, unranked.
   */
  async rankApplicants(hrUserId: string, jobId: string) {
    const pool = await this.applications.rankingPool(hrUserId, jobId);
    if (!pool.length) return { jobId, items: [], insufficientData: [], unscored: [], label: 'Gợi ý của AI — chỉ để tham khảo.' };
    const res = await this.ai.post<{ results: AiTalentResult[]; insufficientData?: AiTalentResult[] }>('/internal/ai/talent', {
      jobId, candidates: pool.map((a) => ({ ref: a.id, cvVersionId: a.cvVersionId })),
    }, TALENT_TIMEOUT_MS);
    const byId = new Map(pool.map((a) => [a.id, a]));
    const toItem = (r: AiTalentResult) => {
      const a = byId.get(r.ref)!;
      return {
        applicationId: a.id, status: a.status, appliedAt: a.appliedAt, allowedTransitions: a.allowedTransitions,
        fullName: a.fullName, email: a.email,
        score: r.displayScore ?? Math.round((r.okfScore ?? 0) * 100), confidence: r.confidence,
        matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, criteria: r.criteria ?? [], limitations: r.limitations ?? [],
        okfVersion: r.okfVersion, ...matchExplanation(r),
      };
    };
    const ranked = res.results.filter((r) => byId.has(r.ref));
    const unranked = (res.insufficientData ?? []).filter((r) => byId.has(r.ref));
    const seen = new Set([...ranked, ...unranked].map((r) => r.ref));
    const items = ranked.map(toItem);
    await this.storeMissingScores(jobId, items);
    return {
      jobId,
      items,
      insufficientData: unranked.map(toItem),
      /** Applicants the AI could not score (CV still being read or failed): listed, never dropped. */
      unscored: pool.filter((a) => !seen.has(a.id)).map((a) => ({
        applicationId: a.id, status: a.status, appliedAt: a.appliedAt, fullName: a.fullName, email: a.email, allowedTransitions: a.allowedTransitions,
      })),
      label: 'Gợi ý của AI — chỉ để tham khảo.',
    };
  }

  /** s49: ranked applicants without a stored score get this one, so dashboard/ATS match the ranking. Best effort. */
  private async storeMissingScores(jobId: string, items: { applicationId: string; score: number }[]) {
    try {
      await this.applications.fillMissingMatchScores(jobId, items.map((i) => ({ applicationId: i.applicationId, score: i.score })));
    } catch (e) {
      this.log.warn(`could not store missing match scores for job ${jobId}: ${(e as Error).message}`);
    }
  }

  async invite(hrUserId: string, jobId: string, ref: string, message?: string) {
    const job = await this.jobs.findOwned(hrUserId, jobId);
    if (job.status !== 'PUBLISHED') throw new BadRequestException('Chỉ mời ứng tuyển vào tin đang mở.');
    const studentId = (await this.profiles.discoverable()).map((p) => p.studentId).find((s) => talentRef(s, jobId) === ref);
    if (!studentId) throw new NotFoundException('Ứng viên không còn trong danh sách tìm kiếm.');
    if (await this.invitations.existsBy({ jobId, studentId })) throw new ConflictException('Đã mời ứng viên này cho tin này.');
    const inv = await this.invitations.save(this.invitations.create({
      jobId, studentId, invitedBy: hrUserId, status: 'PENDING', message: message?.trim() || null,
    }));
    await this.notifications.notify({
      userId: studentId, type: 'TALENT_INVITED', title: 'Bạn được mời ứng tuyển',
      body: `Nhà tuyển dụng mời bạn ứng tuyển vị trí "${job.title}".`, link: '/applications', dedupeKey: `invite:${inv.id}`,
    });
    return { id: inv.id, status: inv.status };
  }

  async myInvitations(studentId: string) {
    const rows = await this.invitations.find({ where: { studentId }, order: { createdAt: 'DESC' }, take: 50 });
    const jobs = await this.jobs.findPublicSummaries([...new Set(rows.map((i) => i.jobId))]);
    return rows.map((i) => ({ id: i.id, status: i.status, message: i.message, createdAt: i.createdAt, job: jobs.get(i.jobId) ?? null }));
  }

  async respond(studentId: string, id: string, decision: 'ACCEPTED' | 'DECLINED') {
    const inv = await this.invitations.findOneBy({ id, studentId });
    if (!inv) throw new NotFoundException();
    if (!canRespond(inv.status)) throw new ConflictException('Lời mời đã được trả lời.');
    inv.status = decision;
    inv.respondedAt = new Date();
    await this.invitations.save(inv);
    if (inv.invitedBy) {
      await this.notifications.notify({
        userId: inv.invitedBy, type: 'TALENT_RESPONDED',
        title: decision === 'ACCEPTED' ? 'Ứng viên đã nhận lời mời' : 'Ứng viên đã từ chối lời mời',
        body: 'Xem chi tiết trong mục Tìm ứng viên.', link: `/employer/talent?jobId=${inv.jobId}`, dedupeKey: `invite-reply:${inv.id}`,
      });
    }
    return { id: inv.id, status: inv.status };
  }

  setDiscoverable(studentId: string, on: boolean) {
    return this.profiles.setDiscoverable(studentId, on);
  }

  /**
   * AI reads the job description (no candidate data) and suggests skills with a minimum level. Terms the dictionary
   * does not know are queued for Admin as knowledge proposals (MASTER PROMPT ADDENDUM §6); a failure there never
   * fails the analysis.
   */
  async analyzeJob(dto: AnalyzeJobDto) {
    const res = await this.ai.post<{ unmatched?: string[] }>('/internal/ai/jd-analysis', {
      title: dto.title, description: dto.description, requirements: dto.requirements ?? '',
    }, ANALYZE_TIMEOUT_MS);
    if (this.knowledge && res?.unmatched?.length) {
      await this.knowledge.recordUnknownTerms(res.unmatched, 'JD_ANALYSIS', `Tin: ${dto.title}`.slice(0, 200)).catch(() => 0);
    }
    return res;
  }
}

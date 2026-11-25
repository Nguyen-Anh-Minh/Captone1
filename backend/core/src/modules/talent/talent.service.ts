import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { ApplicationsService } from '../applications/applications.service';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';
import { AnalyzeJobDto } from './dto/talent.dto';
import { InvitationStatus, TalentInvitation } from './entities/talent-invitation.entity';
import { canRespond, canRevealIdentity, talentAlias, talentRef } from './domain/talent-policy';

interface AiTalentResult {
  ref: string; displayScore: number | null; okfScore: number; confidence: number;
  matchedSkills: unknown[]; missingSkills: unknown[]; factors: unknown[]; okfVersion: string;
}

const TALENT_TIMEOUT_MS = 30_000;
const ANALYZE_TIMEOUT_MS = 60_000;

/** Employer talent search, invitations and AI job-description analysis (VERIFIED_HIRING_PLAN §5). */
@Injectable()
export class TalentService {
  constructor(
    @InjectRepository(TalentInvitation) private readonly invitations: Repository<TalentInvitation>,
    private readonly jobs: JobsService,
    private readonly profiles: ProfileService,
    private readonly applications: ApplicationsService,
    private readonly notifications: NotificationsService,
    private readonly users: UsersService,
    private readonly ai: AiClient,
  ) {}

  /** Students who opted in, ranked by OKF for one of the employer's jobs. Anonymous unless they engaged. */
  async search(hrUserId: string, jobId: string) {
    await this.jobs.findOwned(hrUserId, jobId);
    const pool = await this.profiles.discoverable();
    if (!pool.length) return { jobId, items: [] };
    const byRef = new Map(pool.map((p) => [talentRef(p.studentId, jobId), p.studentId]));
    const res = await this.ai.post<{ results: AiTalentResult[] }>('/internal/ai/talent', {
      jobId, candidates: pool.map((p) => ({ ref: talentRef(p.studentId, jobId), cvVersionId: p.cvVersionId })),
    }, TALENT_TIMEOUT_MS);
    const ids = [...byRef.values()];
    const [applied, invites] = await Promise.all([
      this.applications.applicantIds(jobId),
      this.invitations.findBy({ jobId, studentId: In(ids) }),
    ]);
    const inviteOf = new Map<string, InvitationStatus>(invites.map((i) => [i.studentId, i.status]));
    const known = res.results.filter((r) => byRef.has(r.ref));
    const revealed = known.map((r) => byRef.get(r.ref) as string)
      .filter((id) => canRevealIdentity(inviteOf.get(id) ?? null, applied.has(id)));
    const userOf = new Map((await this.users.findSummaries(revealed)).map((u) => [u.id, u]));
    const items = known.map((r) => {
      const studentId = byRef.get(r.ref) as string;
      const invitation = inviteOf.get(studentId) ?? null;
      const isApplicant = applied.has(studentId);
      const user = userOf.get(studentId);
      return {
        ref: r.ref, alias: talentAlias(r.ref), score: r.displayScore ?? Math.round(r.okfScore * 100), confidence: r.confidence,
        matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, factors: r.factors, okfVersion: r.okfVersion,
        invitation, applied: isApplicant,
        identity: user ? { fullName: user.fullName, email: user.email } : null,
      };
    });
    return { jobId, items };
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

  /** AI reads the job description (no candidate data) and suggests skills with a minimum level. */
  analyzeJob(dto: AnalyzeJobDto) {
    return this.ai.post('/internal/ai/jd-analysis', {
      title: dto.title, description: dto.description, requirements: dto.requirements ?? '',
    }, ANALYZE_TIMEOUT_MS);
  }
}

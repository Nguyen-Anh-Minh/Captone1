import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { AssessmentService } from '../competency/assessments/assessment.service';
import { CvHighlights, CvsService } from '../cvs/cvs.service';
import { JobsService } from '../jobs/jobs.service';
import { User } from '../users/entities/user.entity';
import { contextText, rankJobs } from './domain/student-context';
import { AssistantConversation } from './entities/assistant-conversation.entity';
import { AssistantMessage } from './entities/assistant-message.entity';
import { ChatDto } from './dto/chat.dto';

interface AiChatResponse { reply: string; }

/** Same switch as the AI Service (shared .env): whether CV content may be sent to the LLM. */
/** Off unless LLM_ALLOW_CV_CONTENT=true (BUSINESS_RULES: only with a paid Gemini project); same rule as the AI Service. */
const cvContentAllowed = () => (process.env.LLM_ALLOW_CV_CONTENT ?? 'false').trim().toLowerCase() === 'true';

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly ai: AiClient,
    private readonly ds: DataSource,
    private readonly cvs: CvsService,
    private readonly jobs: JobsService,
    private readonly levels: AssessmentService,
    @InjectRepository(AssistantConversation) private readonly conversations: Repository<AssistantConversation>,
    @InjectRepository(AssistantMessage) private readonly messages: Repository<AssistantMessage>,
  ) {}

  async chat(userId: string, dto: ChatDto) {
    const conversationId = dto.conversationId ?? randomUUID();
    let conversation = dto.conversationId
      ? await this.conversations.findOneBy({ id: conversationId, userId })
      : null;
    if (dto.conversationId && !conversation) throw new NotFoundException('Conversation not found');

    const previous = conversation
      ? await this.messages.find({ where: { conversationId }, order: { id: 'DESC' }, take: 19 })
      : [];
    const history = previous.reverse().map((item) => ({
      role: item.role === 'USER' ? 'user' : 'assistant',
      content: item.content,
    }));
    const [context, owner] = await Promise.all([
      this.studentContext(userId),
      this.ds.getRepository(User).findOne({ where: { id: userId }, select: ['id', 'fullName'] }),
    ]);
    const reply = await this.ai.post<AiChatResponse>('/internal/ai/chat', {
      conversationId,
      userId,
      message: dto.message.trim(),
      history,
      context,
      fullName: owner?.fullName ?? null,
    }, 90_000);

    if (!conversation) {
      conversation = await this.conversations.save(this.conversations.create({
        id: conversationId,
        userId,
        title: dto.message.trim().slice(0, 200),
      }));
    } else {
      await this.conversations.save(conversation);
    }
    await this.messages.save([
      this.messages.create({ conversationId, role: 'USER', content: dto.message.trim() }),
      this.messages.create({ conversationId, role: 'ASSISTANT', content: reply.reply }),
    ]);
    return { conversationId: conversation.id, reply: reply.reply };
  }

  /**
   * Current CV (highlights + skills with their levels) and the open jobs that fit it, rebuilt on every
   * message so a new CV is used at once and a deleted one never is. Each part degrades on its own.
   */
  private async studentContext(userId: string): Promise<string> {
    const [levels, requirements, highlights] = await Promise.all([
      this.levels.skillLevels(userId),
      this.sectorRequirements(userId),
      // LLM_ALLOW_CV_CONTENT=false (CV_PIPELINE_PLAN S3): CV text stays out of the prompt; skills and jobs remain.
      !cvContentAllowed() ? Promise.resolve(null) : this.cvs.currentHighlights(userId).then((r) => r.highlights).catch((): CvHighlights | null => {
        this.logger.warn('CV highlights unavailable for the assistant context');
        return null;
      }),
    ]);
    const skills = levels.skills.map((s) => ({
      skillId: s.skillId,
      skillName: s.skillName,
      levelText: s.level.status === 'ASSESSED' ? `đã đánh giá ${s.level.value}/5`
        : s.level.status === 'SELF_REPORTED' ? `tự khai ${s.level.value}/5` : 'chưa đánh giá',
    }));
    return contextText({
      hasCv: levels.cvVersionId !== null,
      highlights,
      skills,
      jobs: rankJobs(requirements, new Set(skills.map((s) => s.skillId))),
    });
  }

  /** Open-job requirements of the student's sector only (ADR-0008), so the assistant suggests jobs of the CV's sector. */
  private async sectorRequirements(userId: string) {
    const [profile]: { cvVersionId: string | null; field: string | null }[] = await this.ds.query(
      'SELECT cv_source_version_id AS cvVersionId, field FROM student_profiles WHERE user_id = ?', [userId]);
    const { sectors } = await this.jobs.studentSectors(profile?.cvVersionId ?? null, profile?.field ?? null);
    return this.jobs.openJobSkillRequirements(undefined, sectors);
  }
}

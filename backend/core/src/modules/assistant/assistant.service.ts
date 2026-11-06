import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { AssistantConversation } from './entities/assistant-conversation.entity';
import { AssistantMessage } from './entities/assistant-message.entity';
import { ChatDto } from './dto/chat.dto';

interface AiChatResponse { reply: string; }

@Injectable()
export class AssistantService {
  constructor(
    private readonly ai: AiClient,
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
    const reply = await this.ai.post<AiChatResponse>('/internal/ai/chat', {
      conversationId,
      userId,
      message: dto.message.trim(),
      history,
    }, 45_000);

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
}

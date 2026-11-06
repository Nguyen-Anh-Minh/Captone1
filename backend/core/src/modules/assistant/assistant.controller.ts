import { Body, Controller, Post, Req } from '@nestjs/common';
import { ChatDto } from './dto/chat.dto';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly aiClient: AiClient) {}

  @Post('chat')
  async chat(@Body() dto: ChatDto, @Req() req: any) {
    // Gọi sang AI Service qua cổng 8000, path là /internal/ai/chat
    const result = await this.aiClient.post<{ reply: string }>('/internal/ai/chat', {
      message: dto.message,
      userId: req.user?.id || 'test-user-id', // Tạm dùng ID giả nếu chưa có bảo mật
    });
    
    return result;
  }
}
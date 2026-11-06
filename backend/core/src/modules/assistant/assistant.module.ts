import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';

@Module({
  controllers: [AssistantController],
  providers: [AiClient],
})
export class AssistantModule {}
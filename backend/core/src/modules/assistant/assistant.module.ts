import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompetencyModule } from '../competency/competency.module';
import { CvsModule } from '../cvs/cvs.module';
import { JobsModule } from '../jobs/jobs.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { AssistantConversation } from './entities/assistant-conversation.entity';
import { AssistantMessage } from './entities/assistant-message.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AssistantConversation, AssistantMessage]), CvsModule, JobsModule, CompetencyModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}

import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEvent } from './messaging/outbox-event.entity';
import { AiClient } from './ai-client/ai-client.service';
import { MessagingService } from './messaging/messaging.service';
import { StorageService } from './storage/storage.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([OutboxEvent])],
  providers: [StorageService, MessagingService, AiClient],
  exports: [StorageService, MessagingService, AiClient],
})
export class InfrastructureModule {}

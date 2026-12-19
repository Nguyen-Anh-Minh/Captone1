import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEvent } from './messaging/outbox-event.entity';
import { AiClient } from './ai-client/ai-client.service';
import { MailService } from './mail/mail.service';
import { MessagingService } from './messaging/messaging.service';
import { StorageService } from './storage/storage.service';
import { RateLimitModule } from './rate-limit/rate-limit.module';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([OutboxEvent]), RateLimitModule],
  providers: [StorageService, MessagingService, AiClient, MailService],
  exports: [StorageService, MessagingService, AiClient, MailService, RateLimitModule],
})
export class InfrastructureModule {}

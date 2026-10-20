import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEvent } from '../../entities';
import { AiClient } from './ai-client.service';
import { MessagingService } from './messaging.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([OutboxEvent])],
  providers: [StorageService, MessagingService, AiClient],
  exports: [StorageService, MessagingService, AiClient],
})
export class InfraModule {}

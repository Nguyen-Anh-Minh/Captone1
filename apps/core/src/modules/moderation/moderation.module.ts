import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { ModerationRecord } from './entities/moderation-record.entity';
import { ModerationService } from './moderation.service';

/** AuthService comes from the global AuthModule. */
@Module({
  imports: [TypeOrmModule.forFeature([ModerationRecord]), UsersModule, JobsModule, NotificationsModule],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule {}

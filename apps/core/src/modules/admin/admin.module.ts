import { Module } from '@nestjs/common';
import { ModerationModule } from '../moderation/moderation.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminStatsService } from './admin-stats.service';

@Module({
  imports: [UsersModule, ModerationModule],
  controllers: [AdminController],
  providers: [AdminStatsService],
})
export class AdminModule {}

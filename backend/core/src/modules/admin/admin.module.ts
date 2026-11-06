import { Module } from '@nestjs/common';
import { CompaniesModule } from '../companies/companies.module';
import { ModerationModule } from '../moderation/moderation.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminStatsService } from './admin-stats.service';

@Module({
  imports: [UsersModule, ModerationModule, CompaniesModule],
  controllers: [AdminController],
  providers: [AdminStatsService],
})
export class AdminModule {}

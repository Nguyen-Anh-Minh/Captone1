import { Module } from '@nestjs/common';
import { CompaniesModule } from '../companies/companies.module';
import { ModerationModule } from '../moderation/moderation.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminStatsService } from './admin-stats.service';
import { AdminUsersService } from './admin-users.service';
import { AdminCompaniesService } from './admin-companies.service';
import { AdminJobsService } from './admin-jobs.service';
import { AdminAiOpsService } from './admin-ai-ops.service';
import { AdminAiGovernanceService } from './admin-ai-governance.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [UsersModule, ModerationModule, CompaniesModule, NotificationsModule],
  controllers: [AdminController],
  providers: [AdminStatsService, AdminUsersService, AdminCompaniesService, AdminJobsService, AdminAiOpsService, AdminAiGovernanceService],
})
export class AdminModule {}

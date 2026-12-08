import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard, Public } from './common/auth';
import { dataSourceOptions } from './infrastructure/database/data-source';
import { AdminModule } from './modules/admin/admin.module';
import { AuditModule } from './modules/audit/audit.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { AuthModule } from './modules/auth/auth.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { CompetencyModule } from './modules/competency/competency.module';
import { CvsModule } from './modules/cvs/cvs.module';
import { CvRetentionModule } from './modules/cvs/retention/cv-retention.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { InterviewsModule } from './modules/interviews/interviews.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { KnowledgeModule } from './modules/knowledge/knowledge.module';
import { MatchModule } from './modules/match/match.module';
import { MarketModule } from './modules/market/market.module';
import { NotificationEventsModule } from './modules/notifications/events/notification-events.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ProfileModule } from './modules/profile/profile.module';
import { SkillsModule } from './modules/skills/skills.module';
import { TalentModule } from './modules/talent/talent.module';

@Controller('health')
class HealthController {
  @Public() @Get() health() { return { status: 'ok' }; }
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({ ...dataSourceOptions, migrationsRun: true }),
    InfrastructureModule, AuditModule, AuthModule, SkillsModule, ProfileModule, CvsModule, CompaniesModule, JobsModule, ApplicationsModule,
    AssistantModule,
    NotificationsModule, NotificationEventsModule, AdminModule, MatchModule, MarketModule, CompetencyModule, InterviewsModule, CvRetentionModule, TalentModule,
    KnowledgeModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}

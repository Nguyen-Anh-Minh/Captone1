import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard, Public } from './common/auth';
import { dataSourceOptions } from './infrastructure/database/data-source';
import { AdminModule } from './modules/admin/admin';
import { ApplicationsModule } from './modules/applications/applications';
import { AuthModule } from './modules/auth/auth.module';
import { CvsModule } from './modules/cvs/cvs.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { JobsModule } from './modules/jobs/jobs';
import { MatchModule } from './modules/match/match';
import { NotificationsModule } from './modules/notifications/notifications';
import { ProfileModule } from './modules/profile/profile.module';
import { SkillsModule } from './modules/skills/skills.module';

@Controller('health')
class HealthController {
  @Public() @Get() health() { return { status: 'ok' }; }
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({ ...dataSourceOptions, migrationsRun: true }),
    InfrastructureModule, AuthModule, SkillsModule, ProfileModule, CvsModule, JobsModule, ApplicationsModule,
    NotificationsModule, AdminModule, MatchModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}

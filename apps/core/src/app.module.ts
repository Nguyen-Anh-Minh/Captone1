import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard, Public } from './common/auth';
import { ALL_ENTITIES } from './entities';
import { AdminModule } from './modules/admin/admin';
import { ApplicationsModule } from './modules/applications/applications';
import { AuthModule } from './modules/auth/auth.module';
import { CvsModule } from './modules/cvs/cvs';
import { InfraModule } from './modules/infra/infra.module';
import { JobsModule } from './modules/jobs/jobs';
import { MatchModule } from './modules/match/match';
import { NotificationsModule } from './modules/notifications/notifications';
import { ProfileModule } from './modules/profile/profile';

@Controller('health')
class HealthController {
  @Public() @Get() health() { return { status: 'ok' }; }
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL ?? 'postgres://sscip:sscip@localhost:5432/sscip',
      entities: ALL_ENTITIES,
      synchronize: false, // schema is owned by db/schema.sql
    }),
    InfraModule, AuthModule, ProfileModule, CvsModule, JobsModule, ApplicationsModule,
    NotificationsModule, AdminModule, MatchModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CvsModule } from '../cvs/cvs.module';
import { JobsModule } from '../jobs/jobs.module';
import { MatchModule } from '../match/match.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProfileModule } from '../profile/profile.module';
import { UsersModule } from '../users/users.module';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { EmployerDashboardService } from './employer-dashboard.service';
import { ApplicationStatusHistory } from './entities/application-status-history.entity';
import { Application } from './entities/application.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Application, ApplicationStatusHistory]),
    JobsModule, CvsModule, MatchModule, NotificationsModule, UsersModule, ProfileModule,
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService, EmployerDashboardService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}

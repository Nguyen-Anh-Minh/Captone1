import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from '../applications/applications.module';
import { CompetencyModule } from '../competency/competency.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProfileModule } from '../profile/profile.module';
import { UsersModule } from '../users/users.module';
import { TalentInvitation } from './entities/talent-invitation.entity';
import { PublicProfileService } from './public-profile.service';
import {
  EmployerTalentController, PublicProfileController, StudentPublicProfileController, StudentTalentController,
} from './talent.controller';
import { TalentService } from './talent.service';

@Module({
  imports: [TypeOrmModule.forFeature([TalentInvitation]), JobsModule, ProfileModule, ApplicationsModule, NotificationsModule, UsersModule, CompetencyModule],
  controllers: [EmployerTalentController, StudentTalentController, StudentPublicProfileController, PublicProfileController],
  providers: [TalentService, PublicProfileService],
})
export class TalentModule {}

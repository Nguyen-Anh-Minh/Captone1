import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from '../applications/applications.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProfileModule } from '../profile/profile.module';
import { UsersModule } from '../users/users.module';
import { TalentInvitation } from './entities/talent-invitation.entity';
import { EmployerTalentController, StudentTalentController } from './talent.controller';
import { TalentService } from './talent.service';

@Module({
  imports: [TypeOrmModule.forFeature([TalentInvitation]), JobsModule, ProfileModule, ApplicationsModule, NotificationsModule, UsersModule],
  controllers: [EmployerTalentController, StudentTalentController],
  providers: [TalentService],
})
export class TalentModule {}

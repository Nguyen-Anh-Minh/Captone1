import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from '../applications/applications.module';
import { CompaniesModule } from '../companies/companies.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Interview } from './entities/interview.entity';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';

/**
 * HR-09 interviews. Depends on applications (ownership + status machine); applications only touches
 * the `interviews` table inside its own status-change transaction (cancel on final status), so no cycle.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Interview]), ApplicationsModule, CompaniesModule, NotificationsModule],
  controllers: [InterviewsController],
  providers: [InterviewsService],
})
export class InterviewsModule {}

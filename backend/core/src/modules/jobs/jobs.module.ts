import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '../companies/companies.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmployerJobsController, JobDraftController } from './employer-jobs.controller';
import { JobDraftsService } from './job-drafts.service';
import { Bookmark } from './entities/bookmark.entity';
import { JobPosting, JobQualification, JobSkill } from './entities/job-posting.entity';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { SearchSuggestService } from './search-suggest.service';

@Module({
  imports: [TypeOrmModule.forFeature([JobPosting, JobSkill, JobQualification,Bookmark]), CompaniesModule, NotificationsModule],
  controllers: [JobsController, EmployerJobsController, JobDraftController],
  providers: [JobsService, JobDraftsService, SearchSuggestService],
  exports: [JobsService],
})
export class JobsModule {}

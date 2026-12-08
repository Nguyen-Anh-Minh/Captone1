import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '../companies/companies.module';
import { EmployerJobsController, JobDraftController } from './employer-jobs.controller';
import { JobDraftsService } from './job-drafts.service';
import { Bookmark } from './entities/bookmark.entity';
import { JobPosting, JobQualification, JobSkill } from './entities/job-posting.entity';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [TypeOrmModule.forFeature([JobPosting, JobSkill, JobQualification,Bookmark]), CompaniesModule],
  controllers: [JobsController, EmployerJobsController, JobDraftController],
  providers: [JobsService, JobDraftsService],
  exports: [JobsService],
})
export class JobsModule {}

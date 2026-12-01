import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsModule } from '../jobs/jobs.module';
import { CvsModule } from '../cvs/cvs.module';
import { ProfileModule } from '../profile/profile.module';
import { SkillsModule } from '../skills/skills.module';
import { AiJobsService } from './ai-processing/ai-jobs.service';
import { BankReviewController } from './question-bank/bank-review.controller';
import { BankReviewService } from './question-bank/bank-review.service';
import { AiResultsConsumer } from './ai-processing/ai-results.consumer';
import { AssessmentController } from './assessments/assessment.controller';
import { AssessmentService } from './assessments/assessment.service';
import { CompetencyController } from './roadmap/competency.controller';
import { CompetencyService } from './roadmap/competency.service';
import { CvScopeService } from './cv-scope/cv-scope.service';
import { CareerController } from './career/career.controller';
import { CareerService } from './career/career.service';
import {
  AssessmentQuestion, SkillAssessmentAnswer, SkillAssessmentAttempt, SkillCompetency, SkillRubric,
} from './entities/assessment.entity';
import { AiJob } from './entities/ai-job.entity';
import { LearningProgress, SkillLearningPlan } from './entities/learning.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AiJob, LearningProgress, SkillLearningPlan, SkillRubric, SkillCompetency, AssessmentQuestion, SkillAssessmentAttempt, SkillAssessmentAnswer,
    ]),
    JobsModule,
    ProfileModule,
    CvsModule,
    SkillsModule,
  ],
  controllers: [CompetencyController, AssessmentController, BankReviewController, CareerController],
  providers: [BankReviewService, CompetencyService, CareerService, AssessmentService, CvScopeService, AiJobsService, AiResultsConsumer],
  exports: [AssessmentService],
})
export class CompetencyModule {}

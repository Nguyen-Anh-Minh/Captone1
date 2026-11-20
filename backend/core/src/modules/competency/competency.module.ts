import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsModule } from '../jobs/jobs.module';
import { CvsModule } from '../cvs/cvs.module';
import { ProfileModule } from '../profile/profile.module';
import { SkillsModule } from '../skills/skills.module';
import { AiJobsService } from './ai-jobs.service';
import { AiResultsConsumer } from './ai-results.consumer';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';
import { CompetencyController } from './competency.controller';
import { CompetencyService } from './competency.service';
import { CvScopeService } from './cv-scope.service';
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
  controllers: [CompetencyController, AssessmentController],
  providers: [CompetencyService, AssessmentService, CvScopeService, AiJobsService, AiResultsConsumer],
  exports: [AssessmentService],
})
export class CompetencyModule {}

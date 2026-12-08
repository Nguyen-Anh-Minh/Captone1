import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CvsModule } from '../cvs/cvs.module';
import { JobsModule } from '../jobs/jobs.module';
import { SkillsModule } from '../skills/skills.module';
import { ProfileModule } from '../profile/profile.module';
import { MatchResult } from './entities/match-result.entity';
import { MatchController } from './match.controller';
import { MatchService } from './match.service';
import { MatchFeedbackService } from './match-feedback.service';

@Module({
  imports: [TypeOrmModule.forFeature([MatchResult]), CvsModule, JobsModule, ProfileModule, SkillsModule],
  controllers: [MatchController],
  providers: [MatchService, MatchFeedbackService],
  exports: [MatchService, MatchFeedbackService],
})
export class MatchModule {}

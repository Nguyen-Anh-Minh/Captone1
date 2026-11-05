import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsModule } from '../jobs/jobs.module';
import { ProfileModule } from '../profile/profile.module';
import { CompetencyController } from './competency.controller';
import { CompetencyService } from './competency.service';
import { SkillRoadmap, SkillRoadmapItem } from './entities/skill-roadmap.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SkillRoadmap, SkillRoadmapItem]), JobsModule, ProfileModule],
  controllers: [CompetencyController],
  providers: [CompetencyService],
})
export class CompetencyModule {}

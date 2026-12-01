import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SkillsModule } from '../skills/skills.module';
import { StudentProfile } from './entities/student-profile.entity';
import { StudentSkill } from './entities/student-skill.entity';
import { ProfileController } from './profile.controller';
import { GapAnswersService } from './gap-answers.service';
import { ProfileService } from './profile.service';

@Module({
  imports: [TypeOrmModule.forFeature([StudentProfile, StudentSkill]), SkillsModule],
  controllers: [ProfileController],
  providers: [ProfileService, GapAnswersService],
  exports: [ProfileService, GapAnswersService],
})
export class ProfileModule {}

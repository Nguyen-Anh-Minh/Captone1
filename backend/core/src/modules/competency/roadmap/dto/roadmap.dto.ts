import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { LEARNING_STATUSES, LearningStatus } from '../../domain/roadmap-plan';
import { MAX_HOURS_PER_WEEK, MIN_HOURS_PER_WEEK } from '../../domain/skill-gap';

export class RoadmapQuery {
  /** Target job; omitted = every open job. */
  @IsOptional() @IsUUID() jobId?: string;
  /** The student's own weekly study time for the week plan; omitted = ROADMAP_STUDY_HOURS_PER_WEEK (10). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(MIN_HOURS_PER_WEEK) @Max(MAX_HOURS_PER_WEEK) hoursPerWeek?: number;
}

export class UpdateProgressDto {
  @IsIn(LEARNING_STATUSES) status: LearningStatus;
}

export class LearningPlanQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(5) targetLevel: number;
}

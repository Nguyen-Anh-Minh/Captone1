import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { LEARNING_STATUSES, LearningStatus } from '../../domain/roadmap-plan';

export class RoadmapQuery {
  /** Target job; omitted = every open job. */
  @IsOptional() @IsUUID() jobId?: string;
}

export class UpdateProgressDto {
  @IsIn(LEARNING_STATUSES) status: LearningStatus;
}

export class LearningPlanQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(5) targetLevel: number;
}

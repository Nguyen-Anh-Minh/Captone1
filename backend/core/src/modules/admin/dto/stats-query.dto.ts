import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class StatsQuery {
  /** Length of the daily series (new users, applications) for the dashboard charts. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(7) @Max(90) days = 30;
}

export class AiOpsQuery {
  /** Window of the AI operations page: CV uploads, background jobs and LLM calls of the last N days. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90) days = 7;
}

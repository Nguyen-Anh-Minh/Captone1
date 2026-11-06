import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class StatsQuery {
  /** Length of the daily series (new users, applications) for the dashboard charts. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(7) @Max(90) days = 30;
}

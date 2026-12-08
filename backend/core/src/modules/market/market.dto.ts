import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class TrendsQuery {
  @IsOptional() @IsString() @MaxLength(64) sector?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}

export class ForecastQuery {
  /** Comma-separated skill names (max 10). */
  @IsString() @MinLength(1) @MaxLength(400) @Matches(/^[^<>]+$/) skills: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(6) horizon?: number;
}

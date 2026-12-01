import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class RadarQueryDto {
  @IsOptional() @IsString() @MaxLength(64) sector?: string;
  @IsOptional() @IsString() @MaxLength(100) location?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) @Max(60) limit?: number;
}

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class JobQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() field?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsIn(['INTERNSHIP', 'FRESHER', 'PART_TIME']) jobType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) size = 20;
}

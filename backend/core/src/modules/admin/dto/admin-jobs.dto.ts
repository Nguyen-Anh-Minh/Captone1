import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

/** status OPEN = published and not expired; EXPIRED = published but past its deadline. */
export class AdminJobListQuery {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsIn(['DRAFT', 'PENDING', 'PUBLISHED', 'OPEN', 'EXPIRED', 'REJECTED', 'CLOSED']) status?: string;
  @IsOptional() @IsUUID() companyId?: string;
  @IsOptional() @IsString() @MaxLength(64) sector?: string;
  @IsOptional() @Transform(({ value }) => value === true || value === 'true' || value === '1') @IsBoolean() duplicates?: boolean;
  @IsOptional() @IsIn(['createdAt', 'publishedAt', 'title', 'applications']) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsIn([10, 20, 50]) size = 20;
}

/** `updatedAt` = the version of the job the Admin was looking at (409 if HR changed it since). */
export class JobVersionDto {
  @IsISO8601() updatedAt: string;
}

export class JobDecisionDto extends JobVersionDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class AdminCompanyListQuery {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsIn(['PENDING', 'INFO_REQUESTED', 'VERIFIED', 'REJECTED', 'SUSPENDED']) status?: string;
  @IsOptional() @IsIn(['createdAt', 'name', 'openJobs']) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsIn([10, 20, 50]) size = 20;
}

/** Reason of a suspension / note of a request for information: shown to the company's HR. */
export class CompanyNoteDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

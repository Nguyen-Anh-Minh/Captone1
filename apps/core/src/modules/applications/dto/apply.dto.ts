import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ApplyDto {
  @IsUUID() jobId: string;
  @IsUUID() cvVersionId: string;
  @IsOptional() @IsString() @MaxLength(4000) coverLetter?: string;
}

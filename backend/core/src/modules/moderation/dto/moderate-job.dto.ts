import { IsIn, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class ModerateJobDto {
  @IsIn(['APPROVE', 'REJECT']) action: 'APPROVE' | 'REJECT';
  @ValidateIf((o) => o.action === 'REJECT') @IsString() @MaxLength(500) reason?: string;
  /** content_hash of the version the admin read: a decision on a job HR changed meanwhile is refused (409). */
  @IsOptional() @IsString() @MaxLength(128) contentHash?: string;
}

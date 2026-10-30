import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';

export class ModerateJobDto {
  @IsIn(['APPROVE', 'REJECT']) action: 'APPROVE' | 'REJECT';
  @ValidateIf((o) => o.action === 'REJECT') @IsString() @MaxLength(500) reason?: string;
}

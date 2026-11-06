import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';

export class ModerateCompanyDto {
  @IsIn(['APPROVE', 'REJECT']) action: 'APPROVE' | 'REJECT';
  @ValidateIf((o) => o.action === 'REJECT') @IsString() @MaxLength(500) reason?: string;
}

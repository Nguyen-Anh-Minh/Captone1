import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';

export class ModerateUserDto {
  @IsIn(['APPROVE', 'LOCK', 'UNLOCK']) action: 'APPROVE' | 'LOCK' | 'UNLOCK';
  @ValidateIf((o) => o.action === 'LOCK') @IsString() @MaxLength(500) reason?: string;
}

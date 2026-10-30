import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApplicationStatus } from '../entities/application.entity';

export class ChangeStatusDto {
  @IsIn(['UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED']) toStatus: ApplicationStatus;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

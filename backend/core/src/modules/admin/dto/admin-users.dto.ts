import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength,
  Min, ValidateIf,
} from 'class-validator';
import { RoleCode } from '../../users/entities/user.entity';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** GET /admin/users and /admin/users/export. status DELETED lists soft-deleted accounts only. */
export class AdminUserListQuery {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsIn(['STUDENT', 'BUSINESS', 'ADMIN']) role?: RoleCode;
  @IsOptional() @IsIn(['PENDING', 'ACTIVE', 'LOCKED', 'DELETED']) status?: 'PENDING' | 'ACTIVE' | 'LOCKED' | 'DELETED';
  @IsOptional() @Matches(DAY) createdFrom?: string;
  @IsOptional() @Matches(DAY) createdTo?: string;
  @IsOptional() @IsIn(['createdAt', 'fullName', 'email', 'lastLoginAt']) sort?: 'createdAt' | 'fullName' | 'email' | 'lastLoginAt';
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsIn([10, 20, 50]) size = 20;
}

/** Employer accounts come from registration (company + review), so only STUDENT and ADMIN here. */
export class CreateAdminUserDto {
  @IsEmail() @MaxLength(255) email: string;
  @IsString() @IsNotEmpty() @MaxLength(150) fullName: string;
  @IsOptional() @IsString() @MaxLength(20) @Matches(/^[0-9+ ()-]*$/) phone?: string;
  @IsIn(['STUDENT', 'ADMIN']) role: RoleCode.STUDENT | RoleCode.ADMIN;
}

export class UpdateAdminUserDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) fullName?: string;
  @IsOptional() @IsString() @MaxLength(20) @Matches(/^[0-9+ ()-]*$/) phone?: string;
  @IsOptional() @IsIn(['STUDENT', 'BUSINESS', 'ADMIN']) role?: RoleCode;
  /** row_version the form was loaded with (optimistic concurrency). */
  @Type(() => Number) @IsInt() @Min(1) version: number;
}

export class LockUserDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

export class DeleteUserDto {
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export type BulkUserAction = 'LOCK' | 'UNLOCK' | 'DELETE' | 'RESTORE';

export class BulkUsersDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @IsUUID('all', { each: true }) ids: string[];
  @IsIn(['LOCK', 'UNLOCK', 'DELETE', 'RESTORE']) action: BulkUserAction;
  @ValidateIf((o) => o.action === 'LOCK') @IsString() @IsNotEmpty() @MaxLength(500) reason?: string;
}

export class AuditLogQuery {
  @IsOptional() @IsString() @MaxLength(40) action?: string;
  @IsOptional() @IsIn(['USER', 'COMPANY', 'JOB', 'KNOWLEDGE', 'CV_VERSION', 'AI_MODEL']) targetType?: string;
  @IsOptional() @IsString() @MaxLength(64) targetId?: string;
  @IsOptional() @IsUUID() actorId?: string;
  @IsOptional() @IsIn(['SUCCESS', 'DENIED', 'FAILED']) outcome?: 'SUCCESS' | 'DENIED' | 'FAILED';
  @IsOptional() @Matches(DAY) from?: string;
  @IsOptional() @Matches(DAY) to?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsIn([20, 50, 100]) size = 20;
}

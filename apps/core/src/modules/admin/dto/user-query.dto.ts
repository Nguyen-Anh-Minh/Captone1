import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { RoleCode } from '../../users/entities/user.entity';

export class UserQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['STUDENT', 'BUSINESS', 'ADMIN']) role?: RoleCode;
  @IsOptional() @IsIn(['PENDING', 'ACTIVE', 'LOCKED']) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
}

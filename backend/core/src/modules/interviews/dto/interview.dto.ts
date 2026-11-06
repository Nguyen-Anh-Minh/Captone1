import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { MAX_DURATION_MIN, MIN_DURATION_MIN } from '../domain/interview-rules';
import { InterviewMode } from '../entities/interview.entity';

export class ScheduleInterviewDto {
  @Type(() => Date) @IsDate() scheduledAt: Date;
  @IsOptional() @IsInt() @Min(MIN_DURATION_MIN) @Max(MAX_DURATION_MIN) durationMin?: number;
  @IsIn(['ONLINE', 'ONSITE']) mode: InterviewMode;
  /** Meeting link (ONLINE) or address (ONSITE). */
  @IsString() @IsNotEmpty() @MaxLength(500) locationOrLink: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class RescheduleInterviewDto {
  @Type(() => Date) @IsDate() scheduledAt: Date;
  @IsOptional() @IsInt() @Min(MIN_DURATION_MIN) @Max(MAX_DURATION_MIN) durationMin?: number;
  @IsOptional() @IsIn(['ONLINE', 'ONSITE']) mode?: InterviewMode;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(500) locationOrLink?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class CancelInterviewDto {
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class InterviewQuery {
  @IsOptional() @IsUUID() applicationId?: string;
  @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @IsOptional() @Type(() => Date) @IsDate() to?: Date;
}

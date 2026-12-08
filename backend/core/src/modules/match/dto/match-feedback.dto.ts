import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { MATCH_FEEDBACK_RATINGS, type MatchFeedbackRating } from '../match-feedback.service';

export class MatchFeedbackDto {
  @IsUUID() jobId: string;
  @IsIn([...MATCH_FEEDBACK_RATINGS]) rating: MatchFeedbackRating;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

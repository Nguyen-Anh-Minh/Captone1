import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { ROADMAP_ITEM_STATUSES, RoadmapItemStatus } from '../entities/skill-roadmap.entity';

export class RoadmapQuery {
  /** Target job; omitted = gaps against every open job. */
  @IsOptional() @IsUUID() jobId?: string;
}

export class UpdateRoadmapItemDto {
  @IsIn(ROADMAP_ITEM_STATUSES) status: RoadmapItemStatus;
}

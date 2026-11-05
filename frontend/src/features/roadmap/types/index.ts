/**
 * Shapes for the learning roadmap (Figma frame 7).
 * The Core endpoints do not exist yet (FEATURE_MAP: `GET /students/me/roadmap`,
 * `PUT /students/me/roadmap/items/:id` — TBD, owner BE-1). Fields here are the FE proposal;
 * align them with BE-1's contract in docs/FEATURE_MAP.md before wiring the API.
 */

export type RoadmapPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type RoadmapItemStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface RoadmapItem {
  id: number;
  skillName: string;
  priority: RoadmapPriority;
  /** Suggested study window, in weeks from the start of the roadmap. */
  weekFrom: number;
  weekTo: number;
  /** Job titles that ask for this skill. */
  neededFor: string[];
  resources: string[];
  practice: string | null;
  status: RoadmapItemStatus;
}

export interface Roadmap {
  /** Target job the roadmap was built for, or null for "all open jobs". */
  targetJob: { id: string; title: string } | null;
  items: RoadmapItem[];
}

export const PRIORITY_LABEL: Record<RoadmapPriority, string> = {
  HIGH: 'Ưu tiên cao',
  MEDIUM: 'Ưu tiên vừa',
  LOW: 'Ưu tiên thấp',
};

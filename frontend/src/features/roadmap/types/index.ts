/** Shapes of the Core roadmap endpoints (module competency, ST-12). Contract: docs/FEATURE_MAP.md "Hợp đồng API — BE-1". */

export type RoadmapItemStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface RoadmapItem {
  id: string;
  skillId: number;
  skillName: string;
  /** 1 (learn first) … 4 */
  priority: number;
  displayOrder: number;
  currentLevel: number | null;
  targetLevel: number;
  demandCount: number;
  estimatedHours: number | null;
  weekFrom: number;
  weekTo: number;
  learningGuidance: string | null;
  status: RoadmapItemStatus;
  completedAt: string | null;
}

export interface Roadmap {
  id: string;
  title: string;
  jobId: string | null;
  createdAt: string;
  updatedAt: string;
  /** 'CORE_SKILL_GAP' until BE-3 provides AI skill gaps. */
  source: string;
  progress: { completed: number; total: number; percent: number };
  totalWeeks: number;
  items: RoadmapItem[];
}

/** Open job offered as a roadmap target (from public GET /jobs). */
export interface TargetJob {
  id: string;
  title: string;
  company: { name: string };
}

export function priorityLabel(priority: number): string {
  return priority <= 2 ? 'Ưu tiên cao' : 'Ưu tiên vừa';
}

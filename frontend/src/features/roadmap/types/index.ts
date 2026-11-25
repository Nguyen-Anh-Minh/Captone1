/** Shapes of the Core roadmap endpoints (module competency, ST-12, roadmap v2). Contract: docs/FEATURE_MAP.md. */
import type { SkillLevel, TargetLevelSource } from '@/types/skill-level';

/** NEEDS_ASSESSMENT: in the CV, level unknown · TO_LEARN: missing or below target · ACHIEVED: assessed at target. */
export type ItemState = 'NEEDS_ASSESSMENT' | 'TO_LEARN' | 'ACHIEVED';
/** The student's own progress; READY = "đã học xong, chờ đánh giá lại". Never changes a level. */
export type LearningStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'READY';
export type NextAction = 'ASSESS' | 'START' | 'CONTINUE' | 'REASSESS' | 'NONE';

export interface RoadmapItem {
  skillId: number;
  skillName: string;
  state: ItemState;
  inCv: boolean;
  level: SkillLevel;
  targetLevel: number;
  targetLevelSource: TargetLevelSource;
  required: boolean;
  demandCount: number;
  jobTitles: string[];
  reason: string;
  priority: number;
  progress: LearningStatus;
  nextAction: NextAction;
  assessmentAvailable: boolean;
  estimatedHours: number | null;
  weekFrom: number | null;
  weekTo: number | null;
}

export interface Roadmap {
  title: string;
  /** Ngành của CV mà lộ trình lấy mục tiêu khi chưa chọn việc cụ thể (ADR-0008); rỗng = chưa xác định được ngành. */
  sectors?: string[];
  jobId: string | null;
  hasCv: boolean;
  cvVersionId: string | null;
  jobCount: number;
  summary: { needsAssessment: number; toLearn: number; achieved: number; inProgress: number; ready: number };
  totalWeeks: number;
  items: RoadmapItem[];
}

export interface LearningPlan {
  skillId: number;
  targetLevel: number;
  summary: string;
  objectives: string[];
  steps: { title: string; detail: string; hours: number }[];
  practiceProject: { title: string; description: string; acceptanceCriteria: string[] };
  resources: { type: 'DOCUMENTATION' | 'COURSE' | 'TUTORIAL' | 'PRACTICE' | 'BOOK' | 'COMMUNITY'; name: string }[];
  selfCheck: string[];
  aiGenerated: boolean;
}

/** Open job offered as a roadmap target (from public GET /jobs). */
export interface TargetJob {
  id: string;
  title: string;
  company: { name: string };
}

export const RESOURCE_TYPE_LABEL: Record<LearningPlan['resources'][number]['type'], string> = {
  DOCUMENTATION: 'Tài liệu', COURSE: 'Khóa học', TUTORIAL: 'Hướng dẫn', PRACTICE: 'Thực hành', BOOK: 'Sách', COMMUNITY: 'Cộng đồng',
};

export type ParseStatus = 'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED';

export interface CvVersion {
  id: string;
  cvId: string;
  versionNo: number;
  /** Not returned any more (BE-1: no bucket path leaves Core); kept optional for old callers. */
  storageKey?: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  parseStatus: ParseStatus;
  /** Why parsing failed (FAILED only), e.g. a locked PDF or too little text. */
  parseError?: string | null;
  createdAt?: string;
  downloadUrl?: string;
}

export interface Cv {
  id: string;
  studentId: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
  versions?: CvVersion[];
}

export interface CvExtractedSkill {
  id: number;
  name: string;
  confidence: number | null;
  evidence: string | null;
  /** Current student-declared level, or null when the skill is not in the profile yet. */
  proficiency: number | null;
}

export interface CvSkillExtraction {
  versionId: string;
  status: ParseStatus | 'NOT_FOUND';
  skills: CvExtractedSkill[];
}

export interface SkillGapItem {
  name: string;
  category?: string;
  marketDemand: number; // 0 - 100%
  status: 'possessed' | 'missing' | 'in_progress';
  proficiencyRequired?: string;
  userLevel?: string;
}

export interface ImprovementRecommendation {
  id: number;
  title: string;
  why: string; // "vì sao"
  action: string; // "làm gì"
  priority: 'high' | 'medium' | 'low';
}

export interface CvAnalysisReport {
  overallScore: number;
  candidateName: string;
  targetRole: string;
  analyzedAt: string;
  summary: string;
  skillsPossessed: SkillGapItem[];
  skillsMissing: SkillGapItem[];
  recommendations: ImprovementRecommendation[];
  matchingJobsCount: number;
}


/** One time an employer opened the student's CV file through an application (GET /cvs/access-log). */
export interface CvAccessEntry {
  at: string;
  versionNo: number;
  cvName: string;
  jobTitle: string | null;
  companyName: string | null;
}

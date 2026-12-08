/** Shapes of the Core profile and skills endpoints (modules/profile, modules/skills). */

export interface StudentSkill {
  id: number;
  name: string;
  proficiency: number | null;
  /** Who declared `proficiency`; null when there is none. Never an assessed level. */
  proficiencySource: 'LEGACY' | 'SELF_REPORTED' | null;
  /** DECIMAL from MySQL, serialised as text (e.g. "1.5"). */
  years: string | null;
  /** CV version the student confirmed as the source; null means not yet verified from a CV. */
  sourceCvVersionId: string | null;
  /** Skill dictionary category (Language, Framework, Tool, Cloud, Domain, Soft skill); used to group skills. */
  category?: string | null;
}

export interface StudentProfile {
  userId: string;
  headline: string | null;
  field: string | null;
  location: string | null;
  summary: string | null;
  /** Preferences (TC-UM-17): VND per month; shown apart from the match score, never part of it. */
  desiredSalaryMin?: number | null;
  desiredSalaryMax?: number | null;
  careerLevel?: CareerLevel | null;
  employmentType?: EmploymentType | null;
  aiConsentAt: string | null;
  /** Employers may find this student in talent search (opt-in). */
  discoverable?: boolean;
  skills: StudentSkill[];
}

export interface ProfileInput {
  headline?: string;
  field?: string;
  location?: string;
  summary?: string;
  desiredSalaryMin?: number | null;
  desiredSalaryMax?: number | null;
  careerLevel?: CareerLevel | null;
  employmentType?: EmploymentType | null;
}

export type CareerLevel = 'INTERN' | 'FRESHER' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'FREELANCE';
export const CAREER_LEVEL_LABEL: Record<CareerLevel, string> = {
  INTERN: 'Thực tập sinh', FRESHER: 'Fresher', JUNIOR: 'Junior', MIDDLE: 'Middle', SENIOR: 'Senior',
};
export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  FULL_TIME: 'Toàn thời gian', PART_TIME: 'Bán thời gian', INTERNSHIP: 'Thực tập', FREELANCE: 'Tự do / dự án',
};

/** GET /students/me/cv-highlights — extracted from the CURRENT CV only; replaced when a new CV is analysed. */
export interface CvHighlights {
  source: 'AI' | 'RULES';
  summary: string | null;
  gpa: string | null;
  education: { school: string; degree: string | null; period: string | null; gpa: string | null }[];
  experience: { role: string; organization: string | null; period: string | null; highlights: string[] }[];
  projects: { name: string; role: string | null; period: string | null; technologies: string[]; description: string | null }[];
  achievements: string[];
  certifications: { name: string; issuer: string | null; year: string | null }[];
  activities: string[];
  languages: string[];
}

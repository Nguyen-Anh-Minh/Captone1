/** Shapes of the Core profile and skills endpoints (modules/profile, modules/skills). */

export interface StudentSkill {
  id: number;
  name: string;
  proficiency: number;
  /** DECIMAL from MySQL, serialised as text (e.g. "1.5"). */
  years: string | null;
}

export interface StudentProfile {
  userId: string;
  headline: string | null;
  field: string | null;
  location: string | null;
  summary: string | null;
  aiConsentAt: string | null;
  skills: StudentSkill[];
}

export interface ProfileInput {
  headline?: string;
  field?: string;
  location?: string;
  summary?: string;
}

export interface CatalogSkill {
  id: number;
  canonicalName: string;
  category: string | null;
}

export interface SkillInput {
  skillId: number;
  proficiency: number;
  years?: number;
}

export const PROFICIENCY_LEVELS = [1, 2, 3, 4, 5] as const;

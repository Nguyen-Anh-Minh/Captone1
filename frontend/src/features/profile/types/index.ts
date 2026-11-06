/** Shapes of the Core profile and skills endpoints (modules/profile, modules/skills). */

export interface StudentSkill {
  id: number;
  name: string;
  proficiency: number | null;
  /** DECIMAL from MySQL, serialised as text (e.g. "1.5"). */
  years: string | null;
  /** CV version the student confirmed as the source; null means not yet verified from a CV. */
  sourceCvVersionId: string | null;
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

/** Pure helpers of the CV review form (no React). */
export type CareerLevel = 'INTERN' | 'FRESHER' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'FREELANCE';

export interface ReviewSections {
  education: { school: string; degree: string | null; period: string | null; gpa: string | null }[];
  experience: { role: string; organization: string | null; period: string | null; highlights: string[] }[];
  certifications: { name: string; issuer: string | null; year: string | null }[];
}

/** Form values; salary kept as digits, shown with dots. */
export interface ProfileDraft {
  headline: string; summary: string; field: string; location: string;
  salaryMin: string; salaryMax: string; careerLevel: CareerLevel | ''; employmentType: EmploymentType | '';
}

export const CAREER_LEVEL_LABEL: Record<CareerLevel, string> = {
  INTERN: 'Thực tập sinh', FRESHER: 'Fresher', JUNIOR: 'Junior', MIDDLE: 'Middle', SENIOR: 'Senior',
};
export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  FULL_TIME: 'Toàn thời gian', PART_TIME: 'Bán thời gian', INTERNSHIP: 'Thực tập', FREELANCE: 'Tự do / dự án',
};

export const EMPTY_SECTIONS: ReviewSections = { education: [], experience: [], certifications: [] };

const toInt = (digits: string): number | null => (digits.trim() ? Number(digits) : null);

/** First problem of the form, as a sentence; null when it can be saved ("Hoàn thành" also needs the two goals). */
export function reviewProblem(p: ProfileDraft, s: ReviewSections, finishing: boolean): string | null {
  if (finishing && !p.headline.trim()) return 'Nhập chức danh / vị trí bạn muốn ứng tuyển.';
  if (finishing && !p.field) return 'Chọn ngành nghề mong muốn.';
  const min = toInt(p.salaryMin);
  const max = toInt(p.salaryMax);
  if (min != null && max != null && min > max) return 'Mức lương "Đến" phải lớn hơn hoặc bằng mức "Từ".';
  if (s.education.some((e) => !e.school.trim())) return 'Mỗi mục học vấn cần tên trường.';
  if (s.experience.some((x) => !x.role.trim())) return 'Mỗi mục kinh nghiệm cần vị trí / vai trò.';
  if (s.certifications.some((c) => !c.name.trim())) return 'Mỗi chứng chỉ cần tên.';
  return null;
}

/** Body of PUT /students/me/profile from the form (empty text fields are not sent, so they do not erase data). */
export function profileBody(p: ProfileDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    desiredSalaryMin: toInt(p.salaryMin), desiredSalaryMax: toInt(p.salaryMax),
    careerLevel: p.careerLevel || null, employmentType: p.employmentType || null,
  };
  for (const k of ['headline', 'summary', 'field', 'location'] as const) if (p[k].trim()) body[k] = p[k].trim();
  return body;
}

/** The newest version of the newest CV, with its status. */
export function latestVersion<T extends { versionNo: number }>(cvs: { versions?: T[] }[] | undefined): T | null {
  const all = (cvs ?? []).flatMap((c) => c.versions ?? []);
  return all.sort((a, b) => b.versionNo - a.versionNo)[0] ?? null;
}

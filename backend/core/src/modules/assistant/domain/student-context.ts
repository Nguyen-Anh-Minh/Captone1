/**
 * What the assistant knows about the student, as plain text for the prompt. Pure: no Nest/TypeORM.
 * Built on every message from the CURRENT CV only (a deleted or older CV is never included), the
 * student's skill levels, and the open jobs that fit those skills best.
 */
import type { JobSkillRequirement } from '../../jobs/jobs.service';
import type { CvHighlights } from '../../cvs/cvs.service';

export interface SkillLine {
  skillId: number;
  skillName: string;
  levelText: string;
}

export interface JobFit {
  jobId: string;
  title: string;
  score: number;
  matched: string[];
  missingRequired: string[];
  missingPreferred: string[];
}

/** Open jobs ranked by how many of their skills the CV has (required skills count double). */
export function rankJobs(requirements: JobSkillRequirement[], have: ReadonlySet<number>, limit = 5): JobFit[] {
  const byJob = new Map<string, { title: string; reqs: JobSkillRequirement[] }>();
  for (const r of requirements) {
    const job = byJob.get(r.jobId) ?? { title: r.jobTitle, reqs: [] };
    if (!job.reqs.some((x) => x.skillId === r.skillId)) job.reqs.push(r);
    byJob.set(r.jobId, job);
  }
  const weight = (r: JobSkillRequirement) => (r.requirement === 'REQUIRED' ? 2 : 1);
  return [...byJob].map(([jobId, job]) => {
    const total = job.reqs.reduce((s, r) => s + weight(r), 0);
    const got = job.reqs.filter((r) => have.has(r.skillId));
    return {
      jobId,
      title: job.title,
      score: total ? Math.round((got.reduce((s, r) => s + weight(r), 0) / total) * 100) : 0,
      matched: got.map((r) => r.skillName),
      missingRequired: job.reqs.filter((r) => !have.has(r.skillId) && r.requirement === 'REQUIRED').map((r) => r.skillName),
      missingPreferred: job.reqs.filter((r) => !have.has(r.skillId) && r.requirement === 'PREFERRED').map((r) => r.skillName),
    };
  }).filter((j) => j.matched.length > 0)
    .sort((a, b) => b.score - a.score || b.matched.length - a.matched.length || a.title.localeCompare(b.title))
    .slice(0, limit);
}

const list = (items: string[]) => (items.length ? items.join(', ') : 'không');

export function contextText(input: {
  hasCv: boolean;
  highlights: CvHighlights | null;
  skills: SkillLine[];
  jobs: JobFit[];
}): string {
  if (!input.hasCv) {
    return 'Ứng viên CHƯA có CV đã phân tích trên hệ thống. Không có dữ liệu CV, kỹ năng hay việc làm phù hợp.';
  }
  const h = input.highlights;
  const lines: string[] = ['[CV hiện tại của ứng viên]'];
  if (h) {
    if (h.summary) lines.push(`Giới thiệu: ${h.summary}`);
    if (h.gpa) lines.push(`GPA: ${h.gpa}`);
    for (const e of h.education) lines.push(`Học vấn: ${[e.school, e.degree, e.period, e.gpa && `GPA ${e.gpa}`].filter(Boolean).join(' · ')}`);
    for (const x of h.experience) {
      lines.push(`Kinh nghiệm: ${[x.role, x.organization, x.period].filter(Boolean).join(' · ')}${x.highlights.length ? ` — ${x.highlights.join('; ')}` : ''}`);
    }
    for (const p of h.projects) {
      lines.push(`Dự án: ${p.name}${p.role ? ` (${p.role})` : ''}${p.technologies.length ? ` [${p.technologies.join(', ')}]` : ''}${p.description ? ` — ${p.description}` : ''}`);
    }
    if (h.achievements.length) lines.push(`Thành tích: ${h.achievements.join('; ')}`);
    if (h.certifications.length) lines.push(`Chứng chỉ: ${h.certifications.map((c) => [c.name, c.issuer, c.year].filter(Boolean).join(' ')).join('; ')}`);
    if (h.activities.length) lines.push(`Hoạt động: ${h.activities.join('; ')}`);
    if (h.languages.length) lines.push(`Ngoại ngữ: ${h.languages.join('; ')}`);
  }
  lines.push(`Kỹ năng trong CV: ${list(input.skills.map((s) => `${s.skillName} (${s.levelText})`))}`);
  lines.push('', '[Việc làm đang mở phù hợp nhất với kỹ năng trong CV, do hệ thống tính]');
  if (!input.jobs.length) lines.push('Chưa có tin đang mở nào khớp kỹ năng trong CV.');
  input.jobs.forEach((j, i) => {
    lines.push(`${i + 1}. ${j.title} — khớp ${j.score}% · có: ${list(j.matched)} · thiếu (bắt buộc): ${list(j.missingRequired)}`
      + ` · thiếu (ưu tiên): ${list(j.missingPreferred)} · link: /jobs/${j.jobId}`);
  });
  return lines.join('\n').slice(0, 11000);
}

/**
 * s43 demo: post two new jobs WITH an application deadline (hạn nộp), the way an HR account would after the
 * deadline field shipped: one closing 10/12/2026, one closing 30/12/2026. Both go straight to PUBLISHED with a
 * 'job.published' outbox event, like an approved job, so the AI scores them like any other posting.
 * The deadline is the last day to apply; the job disappears from every list at 00:00 (Vietnam) the day after.
 * Existing jobs are not touched. Running it again adds nothing (same company + same title is skipped).
 *
 *   node dist/tools/seed-deadline-jobs.js [--company "<exact company name>"] [--dry-run]
 * Default company: the verified company with the most open platform (non-dataset) jobs.
 */
import { randomUUID } from 'crypto';
import { createConnection, Connection } from 'mysql2/promise';
import { contentHash, jobDeadline } from '../modules/jobs/domain/job-rules';
import { skillKey } from '../modules/market/domain/market-import';

type Req = 'REQUIRED' | 'PREFERRED';
type Draft = {
  deadline: string; title: string; jobType: string; field: string; location: string; isRemote: boolean;
  salaryMin: number; salaryMax: number; experienceMonths: number; description: string; requirements: string; benefits: string;
  skills: [string, Req][]; qualifications: { kind: 'DEGREE' | 'MAJOR' | 'CERTIFICATION'; name: string; requirement: Req }[];
};

export const DRAFTS: Draft[] = [
  {
    deadline: '2026-12-10', title: 'Thực tập sinh Frontend ReactJS (hạn 10/12)', jobType: 'INTERNSHIP', field: 'Công nghệ thông tin',
    location: 'Đà Nẵng', isRemote: false, salaryMin: 3_000_000, salaryMax: 5_000_000, experienceMonths: 0,
    description: 'Tham gia đội phát triển giao diện web: dựng màn hình từ thiết kế Figma bằng ReactJS và TypeScript, gọi REST API, '
      + 'viết kiểm thử thành phần và sửa lỗi giao diện trên nhiều trình duyệt. Có mentor hướng dẫn theo lộ trình 3 tháng.',
    requirements: 'Sinh viên năm 3-4 ngành CNTT hoặc liên quan. Nắm HTML, CSS, JavaScript; đã làm ít nhất một dự án ReactJS '
      + '(môn học hoặc cá nhân). Biết dùng Git. Ưu tiên có TOEIC hoặc IELTS để đọc tài liệu tiếng Anh.',
    benefits: 'Phụ cấp thực tập, mentor 1-1, có cơ hội nhận chính thức sau kỳ thực tập.',
    skills: [['ReactJS', 'REQUIRED'], ['JavaScript', 'REQUIRED'], ['HTML', 'REQUIRED'], ['CSS', 'REQUIRED'], ['TypeScript', 'PREFERRED'], ['Git', 'PREFERRED']],
    qualifications: [{ kind: 'MAJOR', name: 'Công nghệ thông tin', requirement: 'PREFERRED' }, { kind: 'CERTIFICATION', name: 'TOEIC', requirement: 'PREFERRED' }],
  },
  {
    deadline: '2026-12-30', title: 'Lập trình viên Backend Node.js - Fresher (hạn 30/12)', jobType: 'FRESHER', field: 'Công nghệ thông tin',
    location: 'Đà Nẵng', isRemote: false, salaryMin: 8_000_000, salaryMax: 12_000_000, experienceMonths: 6,
    description: 'Phát triển và bảo trì API cho hệ thống tuyển dụng: thiết kế endpoint REST với Node.js/NestJS, viết truy vấn MySQL, '
      + 'viết unit test, đóng gói bằng Docker và tham gia review code cùng nhóm.',
    requirements: 'Tốt nghiệp hoặc sắp tốt nghiệp ngành CNTT. Có ít nhất 6 tháng kinh nghiệm (kể cả thực tập) hoặc dự án Node.js thực tế. '
      + 'Hiểu SQL và REST API; biết Docker là lợi thế. Ưu tiên có IELTS 5.5 trở lên.',
    benefits: 'Lương tháng 13, đánh giá tăng lương 6 tháng/lần, bảo hiểm đầy đủ.',
    skills: [['Node.js', 'REQUIRED'], ['JavaScript', 'REQUIRED'], ['SQL', 'REQUIRED'], ['MySQL', 'PREFERRED'], ['Docker', 'PREFERRED'], ['Git', 'PREFERRED']],
    qualifications: [{ kind: 'DEGREE', name: 'BACHELOR', requirement: 'PREFERRED' }, { kind: 'CERTIFICATION', name: 'IELTS', requirement: 'PREFERRED' }],
  },
];

function args(): Record<string, string> {
  const out: Record<string, string> = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) out[a[i].slice(2)] = a[i + 1]?.startsWith('--') || a[i + 1] == null ? 'true' : a[++i];
  return out;
}

async function skillIds(db: Connection): Promise<Map<string, number>> {
  const idx = new Map<string, number>();
  const [skills] = await db.query('SELECT id, canonical_name FROM skills WHERE is_active = TRUE') as unknown as [{ id: number; canonical_name: string }[]];
  for (const s of skills) idx.set(skillKey(s.canonical_name), s.id);
  const [aliases] = await db.query('SELECT skill_id, alias FROM skill_aliases') as unknown as [{ skill_id: number; alias: string }[]];
  for (const a of aliases) if (!idx.has(skillKey(a.alias))) idx.set(skillKey(a.alias), a.skill_id);
  return idx;
}

async function company(db: Connection, name?: string): Promise<{ id: string; name: string }> {
  const [rows] = name
    ? await db.query(`SELECT id, name FROM companies WHERE name = ? AND verification_status = 'VERIFIED' AND suspended_at IS NULL`, [name])
    : await db.query(`SELECT c.id, c.name FROM companies c JOIN job_postings j ON j.company_id = c.id
        WHERE c.verification_status = 'VERIFIED' AND c.suspended_at IS NULL AND j.origin <> 'DATASET' AND j.status = 'PUBLISHED'
        GROUP BY c.id, c.name ORDER BY COUNT(*) DESC LIMIT 1`);
  const list = rows as { id: string; name: string }[];
  if (!list.length) throw new Error(name ? `No verified, active company named "${name}"` : 'No verified company with platform jobs');
  return list[0];
}

async function main() {
  const a = args();
  const dry = a['dry-run'] === 'true';
  const db = await createConnection({ uri: process.env.DATABASE_URL ?? 'mysql://sscip:sscip@localhost:3306/sscip', charset: 'utf8mb4', timezone: 'Z' });
  const out: Record<string, unknown>[] = [];
  try {
    const c = await company(db, a.company);
    const idx = await skillIds(db);
    for (const d of DRAFTS) {
      const expiresAt = jobDeadline(d.deadline);
      if (typeof expiresAt === 'string') { out.push({ title: d.title, skipped: expiresAt }); continue; }
      const [dup] = await db.query(`SELECT id FROM job_postings WHERE company_id = ? AND title = ? AND status IN ('PENDING','PUBLISHED')`,
        [c.id, d.title]) as unknown as [{ id: string }[]];
      if (dup.length) { out.push({ title: d.title, skipped: 'already posted', id: dup[0].id }); continue; }
      const skills = [...new Map(d.skills.map(([n, r]) => [idx.get(skillKey(n)), r] as const).filter(([id]) => id != null)).entries()]
        .map(([skillId, requirement]) => ({ skillId: skillId as number, requirement, minProficiency: null }));
      const missing = d.skills.filter(([n]) => !idx.has(skillKey(n))).map(([n]) => n);
      const hash = contentHash({ ...d, skills, qualifications: d.qualifications });
      const id = randomUUID();
      out.push({ id, title: d.title, company: c.name, lastDayToApply: d.deadline, hiddenFromUtc: expiresAt.toISOString(),
        skills: skills.length, skillsNotInDictionary: missing });
      if (dry) continue;
      await db.beginTransaction();
      try {
        await db.query(
          `INSERT INTO job_postings (id, company_id, title, job_type, field, location, is_remote, salary_min, salary_max, description,
             requirements, benefits, experience_months, status, content_hash, published_at, expires_at, origin)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, UTC_TIMESTAMP(3), ?, 'PLATFORM')`,
          [id, c.id, d.title, d.jobType, d.field, d.location, d.isRemote, d.salaryMin, d.salaryMax, d.description, d.requirements,
            d.benefits, d.experienceMonths, hash, expiresAt]);
        for (const s of skills) {
          await db.query('INSERT INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, NULL)', [id, s.skillId, s.requirement]);
        }
        for (const q of d.qualifications) {
          await db.query('INSERT INTO job_qualifications (job_id, kind, name, requirement) VALUES (?, ?, ?, ?)', [id, q.kind, q.name, q.requirement]);
        }
        await db.query(`INSERT INTO outbox_events (event_type, payload, status, attempts) VALUES ('job.published', ?, 'PENDING', 0)`,
          [JSON.stringify({ jobId: id, contentHash: hash })]);
        await db.commit();
      } catch (e) {
        await db.rollback();
        throw e;
      }
    }
    console.log(JSON.stringify({ dryRun: dry, jobs: out }, null, 2));
  } finally {
    await db.end();
  }
}

if (require.main === module) main().catch((e) => { console.error('SEED FAILED:', e.message); process.exit(1); });

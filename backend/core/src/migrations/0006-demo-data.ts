import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { contentHash } from '../modules/jobs/domain/job-rules';

/**
 * Demo data for the Figma screens (PHAN_CONG BE-2), development only — skipped when NODE_ENV=production.
 * Accounts (CHANGE THE PASSWORDS outside local dev):
 *   student@sscip.local / Student@12345  ·  hr@sscip.local / Business@12345 (+ hr2..hr5, hr-pending)
 *   admin@sscip.local / Admin@12345 already comes from 0002.
 * Companies are fictional. Logos are generated placeholder images.
 */
const STUDENT_PASSWORD = 'Student@12345';
const BUSINESS_PASSWORD = 'Business@12345';
const STUDENT_EMAIL = 'student@sscip.local';

interface DemoCompany {
  owner: string; ownerName: string; name: string; industry: string; size: string; location: string;
  website: string; description: string; verified: boolean;
}

const COMPANIES: DemoCompany[] = [
  { owner: 'hr@sscip.local', ownerName: 'Nguyễn Thu Hà', name: 'Sao Việt Software', industry: 'Công nghệ thông tin',
    size: '200-500', location: 'Đà Nẵng', website: 'https://saoviet.example.com', verified: true,
    description: 'Công ty phần mềm outsourcing cho thị trường Nhật Bản và Singapore.' },
  { owner: 'hr2@sscip.local', ownerName: 'Trần Minh Quân', name: 'Mekong Fintech', industry: 'Tài chính - Ngân hàng',
    size: '50-200', location: 'TP. Hồ Chí Minh', website: 'https://mekongfintech.example.com', verified: true,
    description: 'Nền tảng thanh toán và ví điện tử cho doanh nghiệp vừa và nhỏ.' },
  { owner: 'hr3@sscip.local', ownerName: 'Lê Hoàng Yến', name: 'Hải Âu Logistics', industry: 'Logistics',
    size: '500+', location: 'Hải Phòng', website: 'https://haiaulogistics.example.com', verified: true,
    description: 'Dịch vụ vận tải, kho bãi và chuỗi cung ứng toàn quốc.' },
  { owner: 'hr4@sscip.local', ownerName: 'Phạm Gia Bảo', name: 'Lotus Accounting', industry: 'Kế toán - Kiểm toán',
    size: '50-200', location: 'Hà Nội', website: 'https://lotusaccounting.example.com', verified: true,
    description: 'Dịch vụ kế toán, thuế và kiểm toán cho doanh nghiệp FDI.' },
  { owner: 'hr5@sscip.local', ownerName: 'Võ Thanh Tâm', name: 'Biển Xanh Digital', industry: 'Marketing - Truyền thông',
    size: '10-50', location: 'Đà Nẵng', website: 'https://bienxanh.example.com', verified: true,
    description: 'Agency marketing số: nội dung, quảng cáo và thiết kế thương hiệu.' },
  { owner: 'hr-pending@sscip.local', ownerName: 'Đặng Quốc Huy', name: 'Núi Ngọc Studio', industry: 'Thiết kế',
    size: '10-50', location: 'Huế', website: 'https://nuingoc.example.com', verified: false,
    description: 'Studio thiết kế UI/UX — đang chờ Admin duyệt (demo màn duyệt công ty).' },
];

type JobType = 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';
interface DemoJob {
  company: number; title: string; type: JobType; field: string; salary: [number, number] | null; remote?: boolean;
  skills: [name: string, req: 'REQUIRED' | 'PREFERRED', min: number][]; pending?: boolean;
}

const IT = 'Công nghệ thông tin';
const JOBS: DemoJob[] = [
  { company: 0, title: 'Thực tập sinh Frontend ReactJS', type: 'INTERNSHIP', field: IT, salary: [3000000, 5000000],
    skills: [['React', 'REQUIRED', 2], ['JavaScript', 'REQUIRED', 2], ['TypeScript', 'PREFERRED', 1], ['Git', 'PREFERRED', 1]] },
  { company: 0, title: 'Fresher Backend NestJS', type: 'FRESHER', field: IT, salary: [8000000, 12000000],
    skills: [['NestJS', 'REQUIRED', 2], ['TypeScript', 'REQUIRED', 2], ['MySQL', 'REQUIRED', 2], ['Docker', 'PREFERRED', 1]] },
  { company: 0, title: 'Thực tập sinh Tester / QA', type: 'INTERNSHIP', field: IT, salary: [3000000, 4000000],
    skills: [['SQL', 'PREFERRED', 1], ['English', 'REQUIRED', 2], ['Communication', 'PREFERRED', 2]] },
  { company: 0, title: 'Fresher Java Spring Boot', type: 'FRESHER', field: IT, salary: [9000000, 13000000],
    skills: [['Java', 'REQUIRED', 3], ['Spring Boot', 'REQUIRED', 2], ['SQL', 'REQUIRED', 2], ['Git', 'PREFERRED', 2]] },
  { company: 0, title: 'Thực tập sinh DevOps', type: 'INTERNSHIP', field: IT, salary: [4000000, 6000000], remote: true,
    skills: [['Linux', 'REQUIRED', 2], ['Docker', 'REQUIRED', 2], ['AWS', 'PREFERRED', 1]] },
  { company: 1, title: 'Fresher Data Analyst', type: 'FRESHER', field: IT, salary: [10000000, 14000000],
    skills: [['SQL', 'REQUIRED', 3], ['Python', 'REQUIRED', 2], ['Excel', 'PREFERRED', 3]] },
  { company: 1, title: 'Thực tập sinh Machine Learning', type: 'INTERNSHIP', field: IT, salary: [5000000, 7000000],
    skills: [['Python', 'REQUIRED', 3], ['Machine Learning', 'REQUIRED', 2], ['English', 'PREFERRED', 2]] },
  { company: 1, title: 'Fresher Mobile Developer', type: 'FRESHER', field: IT, salary: [9000000, 12000000], remote: true,
    skills: [['JavaScript', 'REQUIRED', 2], ['React', 'REQUIRED', 2], ['Git', 'PREFERRED', 2]] },
  { company: 1, title: 'Nhân viên Kinh doanh giải pháp thanh toán', type: 'FRESHER', field: 'Kinh doanh - Bán hàng',
    salary: [8000000, 15000000], skills: [['Communication', 'REQUIRED', 3], ['English', 'PREFERRED', 2]] },
  { company: 2, title: 'Thực tập sinh Điều phối vận tải', type: 'INTERNSHIP', field: 'Logistics', salary: [3000000, 4500000],
    skills: [['Excel', 'REQUIRED', 2], ['Communication', 'REQUIRED', 2], ['Teamwork', 'PREFERRED', 2]] },
  { company: 2, title: 'Nhân viên Xuất nhập khẩu', type: 'FRESHER', field: 'Logistics', salary: [8000000, 11000000],
    skills: [['English', 'REQUIRED', 3], ['Excel', 'REQUIRED', 2]] },
  { company: 2, title: 'Thực tập sinh Quản lý kho', type: 'PART_TIME', field: 'Logistics', salary: [2500000, 3500000],
    skills: [['Excel', 'PREFERRED', 1], ['Teamwork', 'REQUIRED', 2]] },
  { company: 3, title: 'Thực tập sinh Kế toán tổng hợp', type: 'INTERNSHIP', field: 'Kế toán - Kiểm toán', salary: [3000000, 4000000],
    skills: [['Excel', 'REQUIRED', 3], ['Communication', 'PREFERRED', 2]] },
  { company: 3, title: 'Fresher Kiểm toán viên', type: 'FRESHER', field: 'Kế toán - Kiểm toán', salary: [9000000, 12000000],
    skills: [['Excel', 'REQUIRED', 3], ['English', 'REQUIRED', 3]] },
  { company: 3, title: 'Nhân viên Kế toán thuế (bán thời gian)', type: 'PART_TIME', field: 'Kế toán - Kiểm toán', salary: [4000000, 6000000],
    skills: [['Excel', 'REQUIRED', 2]] },
  { company: 3, title: 'Thực tập sinh Nhân sự', type: 'INTERNSHIP', field: 'Nhân sự', salary: [3000000, 4000000],
    skills: [['Communication', 'REQUIRED', 3], ['Teamwork', 'REQUIRED', 2], ['Excel', 'PREFERRED', 1]] },
  { company: 4, title: 'Thực tập sinh Content Marketing', type: 'INTERNSHIP', field: 'Marketing - Truyền thông', salary: [3000000, 4500000],
    skills: [['Communication', 'REQUIRED', 3], ['English', 'PREFERRED', 2]] },
  { company: 4, title: 'Fresher Digital Marketing', type: 'FRESHER', field: 'Marketing - Truyền thông', salary: [8000000, 10000000],
    skills: [['Communication', 'REQUIRED', 2], ['Excel', 'PREFERRED', 2], ['English', 'PREFERRED', 2]] },
  { company: 4, title: 'Thực tập sinh Thiết kế UI/UX', type: 'INTERNSHIP', field: 'Thiết kế', salary: [3500000, 5000000], remote: true,
    skills: [['Figma', 'REQUIRED', 2], ['Communication', 'PREFERRED', 2]] },
  { company: 4, title: 'Cộng tác viên Thiết kế đồ hoạ', type: 'PART_TIME', field: 'Thiết kế', salary: null,
    skills: [['Figma', 'REQUIRED', 2]] },
  // Waiting for moderation (Admin "kiểm duyệt tin" demo).
  { company: 0, title: 'Thực tập sinh Python Backend', type: 'INTERNSHIP', field: IT, salary: [4000000, 6000000], pending: true,
    skills: [['Python', 'REQUIRED', 2], ['SQL', 'PREFERRED', 1]] },
  { company: 2, title: 'Nhân viên Chăm sóc khách hàng', type: 'FRESHER', field: 'Kinh doanh - Bán hàng', salary: [7000000, 9000000],
    pending: true, skills: [['Communication', 'REQUIRED', 3]] },
];

const STUDENT_SKILLS: [name: string, level: number][] = [
  ['JavaScript', 3], ['React', 3], ['Git', 3], ['SQL', 2], ['English', 3], ['Communication', 3],
];

const DEMO_EMAILS = [STUDENT_EMAIL, ...COMPANIES.map((c) => c.owner)];
const DAY_MS = 86_400_000;
const logoUrl = (name: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&size=160&background=0B2A5B&color=ffffff&bold=true`;
const description = (j: DemoJob, company: DemoCompany) =>
  `${company.name} tuyển ${j.title.toLowerCase()} làm việc tại ${company.location}${j.remote ? ' (có thể làm từ xa)' : ''}. `
  + 'Bạn sẽ được hướng dẫn bởi người có kinh nghiệm, tham gia dự án thật và đánh giá định kỳ hằng tháng.';
const requirements = (j: DemoJob) =>
  `Yêu cầu: ${j.skills.map(([s]) => s).join(', ')}. Sinh viên năm 3-4 hoặc mới tốt nghiệp; chủ động, ham học hỏi.`;

export class DemoData1793232000005 implements MigrationInterface {
  name = 'DemoData1793232000005';

  async up(q: QueryRunner): Promise<void> {
    if (process.env.NODE_ENV === 'production') return;
    const skillIds = await this.skillIds(q);
    const now = Date.now();

    const studentId = randomUUID();
    await q.query(
      `INSERT INTO users (id, email, password_hash, role_id, full_name, status, email_verified_at)
       VALUES (?, ?, ?, 1, 'Trần Thị Mai', 'ACTIVE', UTC_TIMESTAMP(3))`,
      [studentId, STUDENT_EMAIL, await bcrypt.hash(STUDENT_PASSWORD, 10)],
    );
    await q.query(
      `INSERT INTO student_profiles (user_id, headline, field, location, summary) VALUES (?, ?, ?, ?, ?)`,
      [studentId, 'Sinh viên năm 4 ngành Công nghệ phần mềm', IT, 'Đà Nẵng', 'Yêu thích frontend, đang tìm thực tập ReactJS.'],
    );
    for (const [name, level] of STUDENT_SKILLS) {
      await q.query(`INSERT INTO student_skills (student_id, skill_id, proficiency) VALUES (?, ?, ?)`, [studentId, skillIds.get(name), level]);
    }

    const businessHash = await bcrypt.hash(BUSINESS_PASSWORD, 10);
    const companyIds: string[] = [];
    for (const c of COMPANIES) {
      const ownerId = randomUUID();
      const companyId = randomUUID();
      companyIds.push(companyId);
      await q.query(
        `INSERT INTO users (id, email, password_hash, role_id, full_name, status, email_verified_at)
         VALUES (?, ?, ?, 2, ?, ?, UTC_TIMESTAMP(3))`,
        [ownerId, c.owner, businessHash, c.ownerName, c.verified ? 'ACTIVE' : 'PENDING'],
      );
      await q.query(
        `INSERT INTO companies (id, owner_user_id, name, industry, size_range, location, website, description, logo_url,
           verification_status, verified_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${c.verified ? 'UTC_TIMESTAMP(3)' : 'NULL'})`,
        [companyId, ownerId, c.name, c.industry, c.size, c.location, c.website, c.description, logoUrl(c.name),
          c.verified ? 'VERIFIED' : 'PENDING'],
      );
    }

    for (const [i, j] of JOBS.entries()) {
      const company = COMPANIES[j.company];
      const jobId = randomUUID();
      const skills = j.skills.map(([name, requirement, min]) => ({ skillId: skillIds.get(name)!, requirement, min }));
      const content = { title: j.title, description: description(j, company), requirements: requirements(j), skills };
      const publishedAt = j.pending ? null : new Date(now - i * DAY_MS);
      await q.query(
        `INSERT INTO job_postings (id, company_id, title, job_type, field, location, is_remote, salary_min, salary_max,
           description, requirements, benefits, status, content_hash, published_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [jobId, companyIds[j.company], j.title, j.type, j.field, company.location, j.remote ?? false,
          j.salary?.[0] ?? null, j.salary?.[1] ?? null, content.description, content.requirements,
          'Phụ cấp, laptop, mentor 1-1, cơ hội lên chính thức.', j.pending ? 'PENDING' : 'PUBLISHED', contentHash(content),
          publishedAt, new Date(now + 60 * DAY_MS)],
      );
      for (const s of skills) {
        await q.query(`INSERT INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, ?)`,
          [jobId, s.skillId, s.requirement, s.min]);
      }
    }
  }

  async down(q: QueryRunner): Promise<void> {
    const marks = DEMO_EMAILS.map(() => '?').join(', ');
    const users = `SELECT id FROM users WHERE email IN (${marks})`;
    const companies = `SELECT id FROM companies WHERE owner_user_id IN (${users})`;
    const jobs = `SELECT id FROM job_postings WHERE company_id IN (${companies})`;
    const twice = [...DEMO_EMAILS, ...DEMO_EMAILS];
    // Rows that reference demo users/jobs without ON DELETE CASCADE, children first.
    await q.query(`DELETE FROM company_reviews WHERE company_id IN (${companies}) OR student_id IN (${users})`, twice);
    await q.query(`DELETE FROM applications WHERE job_id IN (${jobs}) OR student_id IN (${users})`, twice);
    await q.query(`DELETE FROM mock_interview_sessions WHERE job_id IN (${jobs}) OR student_id IN (${users})`, twice);
    await q.query(`DELETE FROM application_status_history WHERE changed_by IN (${users})`, DEMO_EMAILS);
    await q.query(`DELETE FROM users WHERE email IN (${marks})`, DEMO_EMAILS); // cascades profiles, companies, jobs, bookmarks...
  }

  private async skillIds(q: QueryRunner): Promise<Map<string, number>> {
    const rows: { id: number; name: string }[] = await q.query(`SELECT id, canonical_name AS name FROM skills`);
    return new Map(rows.map((r) => [r.name, Number(r.id)]));
  }
}

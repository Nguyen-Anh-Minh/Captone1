import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Role accounts for local development (one student, five employers, one employer waiting for approval) — skipped when NODE_ENV=production.
 * Accounts (CHANGE THE PASSWORDS outside local dev):
 *   student@sscip.local / Student@12345  ·  hr@sscip.local / Business@12345 (+ hr2..hr5, hr-pending)
 *   admin@sscip.local / Admin@12345 already comes from 0002.
 * The companies are fictional test accounts (needed to sign in as an employer). No job posting is seeded: postings come from 0045 (real data).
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

const IT = 'Công nghệ thông tin';
const STUDENT_SKILLS: [name: string, level: number][] = [
  ['JavaScript', 3], ['React', 3], ['Git', 3], ['SQL', 2], ['English', 3], ['Communication', 3],
];

const DEMO_EMAILS = [STUDENT_EMAIL, ...COMPANIES.map((c) => c.owner)];
const logoUrl = (name: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&size=160&background=0B2A5B&color=ffffff&bold=true`;
export class DemoData1793232000005 implements MigrationInterface {
  name = 'DemoData1793232000005';

  async up(q: QueryRunner): Promise<void> {
    if (process.env.NODE_ENV === 'production') return;
    const skillIds = await this.skillIds(q);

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
    for (const c of COMPANIES) {
      const ownerId = randomUUID();
      const companyId = randomUUID();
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

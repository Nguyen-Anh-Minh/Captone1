import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';

/** Skill dictionary + aliases, and a development admin account outside production (former db/seed.sql). */
const SKILLS: [name: string, category: string][] = [
  ['Python', 'Language'], ['JavaScript', 'Language'], ['TypeScript', 'Language'], ['Java', 'Language'],
  ['C#', 'Language'], ['C++', 'Language'], ['SQL', 'Language'], ['React', 'Framework'], ['Next.js', 'Framework'],
  ['Node.js', 'Framework'], ['NestJS', 'Framework'], ['Spring Boot', 'Framework'], ['Docker', 'Tool'], ['Git', 'Tool'],
  ['Linux', 'Tool'], ['AWS', 'Cloud'], ['Networking', 'Domain'], ['Machine Learning', 'Domain'],
  ['Communication', 'Soft skill'], ['Teamwork', 'Soft skill'], ['English', 'Soft skill'], ['Excel', 'Tool'],
  ['Figma', 'Tool'], ['PostgreSQL', 'Tool'], ['MySQL', 'Tool'],
];

const ALIASES: [skill: string, alias: string][] = [
  ['JavaScript', 'js'], ['JavaScript', 'javascript'], ['TypeScript', 'ts'], ['React', 'reactjs'], ['React', 'react.js'],
  ['Node.js', 'nodejs'], ['Node.js', 'node js'], ['Next.js', 'nextjs'], ['PostgreSQL', 'postgres'], ['C#', 'c sharp'],
  ['Machine Learning', 'ml'], ['Excel', 'ms excel'], ['Spring Boot', 'springboot'], ['AWS', 'amazon web services'],
];

const DEV_ADMIN_EMAIL = 'admin@sscip.local';

export class SeedReferenceData1793232000001 implements MigrationInterface {
  name = 'SeedReferenceData1793232000001';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT IGNORE INTO skills (canonical_name, category) VALUES ${SKILLS.map(() => '(?, ?)').join(', ')}`,
      SKILLS.flat(),
    );
    for (const [skill, alias] of ALIASES) {
      await q.query(
        `INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`,
        [alias, skill],
      );
    }
    if (process.env.NODE_ENV === 'production') return;
    // Development only. CHANGE THE PASSWORD.
    await q.query(
      `INSERT IGNORE INTO users (id, email, password_hash, role_id, full_name, status) VALUES (?, ?, ?, 3, 'Administrator', 'ACTIVE')`,
      [randomUUID(), DEV_ADMIN_EMAIL, await bcrypt.hash('Admin@12345', 10)],
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DELETE FROM users WHERE email = ?`, [DEV_ADMIN_EMAIL]);
    await q.query(`DELETE FROM skill_aliases`);
    await q.query(`DELETE FROM skills`);
  }
}

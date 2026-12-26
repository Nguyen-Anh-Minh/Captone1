import { MigrationInterface } from 'typeorm';

/**
 * Formerly the official logos of the companies of 0023.
 * 2026-12-26: it set the logos of companies that existed only to carry invented postings; those companies are gone (0045).
 * The class stays because databases already record it as run.
 */
export class DemoCompanyLogos1794000000024 implements MigrationInterface {
  name = 'DemoCompanyLogos1794000000024';

  async up(): Promise<void> { /* nothing to do */ }

  async down(): Promise<void> { /* nothing to undo */ }
}

import { MigrationInterface } from 'typeorm';

/**
 * Formerly logo variants with a dark plate for three companies of 0023.
 * 2026-12-26: it set the logos of companies that existed only to carry invented postings; those companies are gone (0045).
 * The class stays because databases already record it as run.
 */
export class LogoPlates1794000000025 implements MigrationInterface {
  name = 'LogoPlates1794000000025';

  async up(): Promise<void> { /* nothing to do */ }

  async down(): Promise<void> { /* nothing to undo */ }
}

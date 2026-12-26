import { MigrationInterface } from 'typeorm';

/**
 * Formerly the logos of the companies of 0026.
 * 2026-12-26: it set the logos of companies that existed only to carry invented postings; those companies are gone (0045).
 * The class stays because databases already record it as run.
 */
export class DemoLogos3001794000000027 implements MigrationInterface {
  name = 'DemoLogos3001794000000027';

  async up(): Promise<void> { /* nothing to do */ }

  async down(): Promise<void> { /* nothing to undo */ }
}

import { MigrationInterface } from 'typeorm';

/**
 * Formerly 90 invented postings and 16 fictional companies for the non-IT sectors (ADR-0008).
 * 2026-12-26: the invented postings (and the companies that existed only to carry them) were removed from this file;
 * migration 0045 removes them from databases created before that day.
 * The class stays because databases already record it as run.
 */
export class DemoJobsSectors1794000000029 implements MigrationInterface {
  name = 'DemoJobsSectors1794000000029';

  async up(): Promise<void> { /* nothing to seed */ }

  async down(): Promise<void> { /* nothing to undo */ }
}

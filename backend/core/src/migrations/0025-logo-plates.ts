import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Three official logos are white wordmarks made for the companies' coloured headers (CellphoneS, GEARVN, Axon
 * Active) and disappear on a white card. They now point at "plate" files in frontend/public/logos: the unchanged
 * official logo on the header colour of the company's own website (CellphoneS #D70018, GEARVN #C10007,
 * Axon Active #0A1628). Only rows still using the 0024 file are switched.
 */
const SWAPS: [company: string, from: string, to: string][] = [
  ['CellphoneS', '/logos/cellphones.webp', '/logos/cellphones-plate.svg'],
  ['GEARVN', '/logos/gearvn.svg', '/logos/gearvn-plate.svg'],
  ['Axon Active Vietnam', '/logos/axonactive.webp', '/logos/axonactive-plate.svg'],
];

export class LogoPlates1794000000025 implements MigrationInterface {
  name = 'LogoPlates1794000000025';

  async up(q: QueryRunner): Promise<void> {
    for (const [name, from, to] of SWAPS) {
      await q.query('UPDATE companies SET logo_url = ? WHERE name = ? AND logo_url = ?', [to, name, from]);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const [name, from, to] of SWAPS) {
      await q.query('UPDATE companies SET logo_url = ? WHERE name = ? AND logo_url = ?', [from, name, to]);
    }
  }
}

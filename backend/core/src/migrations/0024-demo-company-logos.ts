import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Official logos for the demo companies of 0023, saved from each company's own website into frontend/public/logos
 * (served by the web app itself: no third-party request, works offline). Only fills companies that have no logo yet,
 * so a logo an employer set later is never overwritten. Sources: docs/demo-data/README.md §1.
 */
const LOGOS: [company: string, path: string][] = [
  ['Thế Giới Di Động', '/logos/thegioididong.png'],
  ['FPT Shop', '/logos/fptshop.webp'],
  ['CellphoneS', '/logos/cellphones.webp'],
  ['Phong Vũ', '/logos/phongvu.svg'],
  ['GEARVN', '/logos/gearvn.svg'],
  ['Hoàng Hà Mobile', '/logos/hoanghamobile.svg'],
  ['Enclave', '/logos/enclave.webp'],
  ['Axon Active Vietnam', '/logos/axonactive.webp'],
];

export class DemoCompanyLogos1794000000024 implements MigrationInterface {
  name = 'DemoCompanyLogos1794000000024';

  async up(q: QueryRunner): Promise<void> {
    for (const [name, path] of LOGOS) {
      await q.query('UPDATE companies SET logo_url = ? WHERE name = ? AND logo_url IS NULL', [path, name]);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const [name, path] of LOGOS) {
      await q.query('UPDATE companies SET logo_url = NULL WHERE name = ? AND logo_url = ?', [name, path]);
    }
  }
}

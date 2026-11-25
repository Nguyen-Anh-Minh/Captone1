import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Official logos for the 31 companies added by 0026 (they were inserted with logo_url = NULL).
 * Files live in frontend/public/logos and were taken from each company's own website on 2026-11-26;
 * the source URL of every file is recorded in docs/demo-data/recruitment/companies.json (logo_source).
 * A company is matched by its demo owner account (hr.<key>@sscip.local, created by 0026) and only updated
 * while logo_url is still NULL, so a logo the employer uploaded later is never overwritten.
 * DEK Technologies shows the Endava logo: dektech.com.au now redirects to endava.com (Endava acquired DEK in 2023).
 */
const LOGOS: [owner: string, logo: string][] = [
  ['hr.viettel@sscip.local', '/logos/viettel.png'],
  ['hr.vnpt@sscip.local', '/logos/vnpt.png'],
  ['hr.fpttelecom@sscip.local', '/logos/fpttelecom.svg'],
  ['hr.vng@sscip.local', '/logos/vng.svg'],
  ['hr.cmc@sscip.local', '/logos/cmc.png'],
  ['hr.nashtech@sscip.local', '/logos/nashtech.svg'],
  ['hr.kms@sscip.local', '/logos/kms.svg'],
  ['hr.tma@sscip.local', '/logos/tma.webp'],
  ['hr.rikkei@sscip.local', '/logos/rikkei.webp'],
  ['hr.dek@sscip.local', '/logos/endava-plate.svg'],
  ['hr.bkav@sscip.local', '/logos/bkav.svg'],
  ['hr.momo@sscip.local', '/logos/momo.svg'],
  ['hr.tiki@sscip.local', '/logos/tiki.png'],
  ['hr.misa@sscip.local', '/logos/misa.svg'],
  ['hr.gameloft@sscip.local', '/logos/gameloft.svg'],
  ['hr.bosch@sscip.local', '/logos/bosch.svg'],
  ['hr.samsung@sscip.local', '/logos/samsung.svg'],
  ['hr.lg@sscip.local', '/logos/lg.svg'],
  ['hr.dell@sscip.local', '/logos/dell.svg'],
  ['hr.hp@sscip.local', '/logos/hp.svg'],
  ['hr.lenovo@sscip.local', '/logos/lenovo.png'],
  ['hr.asus@sscip.local', '/logos/asus.svg'],
  ['hr.acer@sscip.local', '/logos/acer.svg'],
  ['hr.msi@sscip.local', '/logos/msi.png'],
  ['hr.xiaomi@sscip.local', '/logos/xiaomi.svg'],
  ['hr.oppo@sscip.local', '/logos/oppo.svg'],
  ['hr.vivo@sscip.local', '/logos/vivo.svg'],
  ['hr.didongviet@sscip.local', '/logos/didongviet.svg'],
  ['hr.nguyenkim@sscip.local', '/logos/nguyenkim.svg'],
  ['hr.hacom@sscip.local', '/logos/hacom.png'],
  ['hr.anphat@sscip.local', '/logos/anphat.png'],
];

const SET = `UPDATE companies c JOIN users u ON u.id = c.owner_user_id SET c.logo_url = ? WHERE u.email = ?`;

export class DemoLogos3001794000000027 implements MigrationInterface {
  name = 'DemoLogos3001794000000027';

  async up(q: QueryRunner): Promise<void> {
    for (const [owner, logo] of LOGOS) {
      await q.query(`${SET} AND c.logo_url IS NULL`, [logo, owner]);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const [owner, logo] of LOGOS) {
      await q.query(`UPDATE companies c JOIN users u ON u.id = c.owner_user_id SET c.logo_url = NULL
                     WHERE u.email = ? AND c.logo_url = ?`, [owner, logo]);
    }
  }
}

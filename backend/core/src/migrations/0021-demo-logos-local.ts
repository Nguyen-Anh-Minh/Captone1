import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Demo companies stop using ui-avatars.com logos (seeded by 0006). That third-party service received every demo
 * company name and the logos broke offline. With logo_url NULL the web shows its own tinted initials (utils/tone.ts).
 * Only URLs pointing at ui-avatars.com are cleared; logos a company uploaded itself are left alone.
 */
const AVATAR_PREFIX = 'https://ui-avatars.com/';
const DEMO_COMPANIES = [
  'Sao Việt Software', 'Mekong Fintech', 'Hải Âu Logistics', 'Lotus Accounting', 'Biển Xanh Digital', 'Núi Ngọc Studio',
];
const avatarUrl = (name: string) =>
  `${AVATAR_PREFIX}api/?name=${encodeURIComponent(name)}&size=160&background=0B2A5B&color=ffffff&bold=true`;

export class DemoLogosLocal1794000000021 implements MigrationInterface {
  name = 'DemoLogosLocal1794000000021';

  async up(q: QueryRunner): Promise<void> {
    await q.query('UPDATE companies SET logo_url = NULL WHERE logo_url LIKE ?', [`${AVATAR_PREFIX}%`]);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const name of DEMO_COMPANIES) {
      await q.query('UPDATE companies SET logo_url = ? WHERE name = ? AND logo_url IS NULL', [avatarUrl(name), name]);
    }
  }
}

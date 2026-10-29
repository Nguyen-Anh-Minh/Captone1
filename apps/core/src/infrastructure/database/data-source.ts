import { DataSource, DataSourceOptions } from 'typeorm';
import { ALL_ENTITIES } from '../../entities';
import { InitialSchema1793232000000 } from '../../migrations/0001-initial-schema';
import { SeedReferenceData1793232000001 } from '../../migrations/0002-seed-reference-data';

/** Single source of DB options for the Nest app and the TypeORM CLI (ADR-05, ADR-10). */
export const dataSourceOptions: DataSourceOptions = {
  type: 'mysql',
  url: process.env.DATABASE_URL ?? 'mysql://sscip:sscip@localhost:3306/sscip',
  charset: 'utf8mb4_0900_ai_ci',
  timezone: 'Z',
  entities: ALL_ENTITIES,
  migrations: [InitialSchema1793232000000, SeedReferenceData1793232000001],
  migrationsTableName: 'migrations',
  synchronize: false,
};

export default new DataSource(dataSourceOptions);

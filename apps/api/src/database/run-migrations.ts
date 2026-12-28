import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

import { runWithStartLock } from './run-with-start-lock';

interface RunMigrationsOptions {
  databaseUrl: string;
  migrationsFolder: string;
}

const applyMigrations = async ({
  databaseUrl,
  migrationsFolder,
}: RunMigrationsOptions): Promise<void> => {
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await migrate(drizzle(pool), { migrationsFolder });
  } finally {
    await pool.end();
  }
};

export const runMigrations = async (options: RunMigrationsOptions): Promise<void> =>
  runWithStartLock({
    databaseUrl: options.databaseUrl,
    run: () => applyMigrations(options),
  });

import type { Client } from 'pg';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { API_ENVIRONMENT, API_PACKAGE_DIR } from '../constants/environment';
import { changeDisposableDatabase } from './disposable-database';

const execFileAsync = promisify(execFile);

const SEED_ENTRYPOINT = 'dist/seed.js';
const EMPTY_LENGTH = 0;

const truncatePublicTables = async (client: Client): Promise<void> => {
  const { rows } = await client.query<{ identifier: string }>(
    "SELECT format('%I.%I', schemaname, tablename) AS identifier FROM pg_tables WHERE schemaname = 'public'",
  );
  const tableList = rows.map((row) => row.identifier);

  if (tableList.length === EMPTY_LENGTH) {
    throw new Error('The e2e database has no tables. Start the API once so it runs migrations.');
  }

  await client.query(`TRUNCATE TABLE ${tableList.join(', ')} RESTART IDENTITY CASCADE`);
};

const seedDatabase = async (): Promise<void> => {
  await execFileAsync(process.execPath, [SEED_ENTRYPOINT], {
    cwd: API_PACKAGE_DIR,
    env: { ...process.env, ...API_ENVIRONMENT },
  });
};

export const resetDatabase = async (): Promise<void> => {
  await changeDisposableDatabase(truncatePublicTables);
  await seedDatabase();
};

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Client } from 'pg';

import {
  API_ENVIRONMENT,
  API_PACKAGE_DIR,
  E2E_DATABASE_NAME_SUFFIX,
  E2E_DATABASE_URL,
} from '../constants/environment';

const execFileAsync = promisify(execFile);

const SEED_ENTRYPOINT = 'dist/seed.js';
const EMPTY_LENGTH = 0;

const assertDisposableDatabaseUrl = (databaseUrl: string): void => {
  const databaseName = new URL(databaseUrl).pathname.replace(/^\//, '');

  if (!databaseName.endsWith(E2E_DATABASE_NAME_SUFFIX)) {
    throw new Error(
      `Refusing to reset "${databaseName}": the e2e suite only truncates databases named *${E2E_DATABASE_NAME_SUFFIX}.`,
    );
  }
};

const assertConnectedToDisposableDatabase = async (client: Client): Promise<void> => {
  const { rows } = await client.query<{ name: string }>('SELECT current_database() AS name');
  const [connectedRow] = rows;
  const connectedName = connectedRow?.name ?? '';

  if (!connectedName.endsWith(E2E_DATABASE_NAME_SUFFIX)) {
    throw new Error(
      `Refusing to reset "${connectedName}": the server reports a database that is not named *${E2E_DATABASE_NAME_SUFFIX}.`,
    );
  }
};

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
  assertDisposableDatabaseUrl(E2E_DATABASE_URL);

  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();

  try {
    await assertConnectedToDisposableDatabase(client);
    await truncatePublicTables(client);
  } finally {
    await client.end();
  }

  await seedDatabase();
};

import { Client } from 'pg';

import { E2E_DATABASE_NAME_SUFFIX, E2E_DATABASE_URL } from '../constants/environment';

const assertDisposableDatabaseUrl = (databaseUrl: string): void => {
  const databaseName = new URL(databaseUrl).pathname.replace(/^\//, '');

  if (!databaseName.endsWith(E2E_DATABASE_NAME_SUFFIX)) {
    throw new Error(
      `Refusing to change "${databaseName}": the e2e suite only changes databases named *${E2E_DATABASE_NAME_SUFFIX}.`,
    );
  }
};

const assertConnectedToDisposableDatabase = async (client: Client): Promise<void> => {
  const { rows } = await client.query<{ name: string }>('SELECT current_database() AS name');
  const [connectedRow] = rows;
  const connectedName = connectedRow?.name ?? '';

  if (!connectedName.endsWith(E2E_DATABASE_NAME_SUFFIX)) {
    throw new Error(
      `Refusing to change "${connectedName}": the server reports a database that is not named *${E2E_DATABASE_NAME_SUFFIX}.`,
    );
  }
};

export const changeDisposableDatabase = async (
  change: (client: Client) => Promise<void>,
): Promise<void> => {
  assertDisposableDatabaseUrl(E2E_DATABASE_URL);

  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();

  try {
    await assertConnectedToDisposableDatabase(client);
    await change(client);
  } finally {
    await client.end();
  }
};

import type { PoolClient } from 'pg';
import type { StartedTestContainer } from 'testcontainers';

import { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { endPool } from '../helpers/end-pool.js';
import { configureTestEnvironment, stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const ADMIN_SHUTDOWN_CODE = '57P01';
const CLIENT_CLOSE_DELAY_MS = 1000;

let container: StartedTestContainer | undefined = undefined;
let databaseUrl = '';

const delayClientClose = (client: PoolClient): void => {
  if (!(client instanceof Client)) {
    throw new TypeError('expected the pool to create a pg Client');
  }
  const closeClient = client.end.bind(client);
  client.end = (callback?: (error: Error) => void) => {
    setTimeout(() => closeClient(callback ?? (() => undefined)), CLIENT_CLOSE_DELAY_MS);

    return Promise.resolve();
  };
};

const openIdleClientWithSlowClose = async (pool: Pool, errorList: Error[]): Promise<void> => {
  pool.on('error', (error) => errorList.push(error));
  pool.on('connect', delayClientClose);
  await pool.query('SELECT 1');
};

const waitForClosedClient = (pool: Pool): Promise<void> =>
  new Promise((resolve) => {
    pool.once('remove', () => resolve());
  });

beforeAll(async () => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ container });
}, BOOT_TIMEOUT_MS);

describe('the pools of a spec', () => {
  it('reject a query whose connection Postgres ends', async () => {
    const pool = new Pool({ connectionString: databaseUrl });
    try {
      await expect(
        pool.query('SELECT pg_terminate_backend(pg_backend_pid())'),
      ).rejects.toMatchObject({ code: ADMIN_SHUTDOWN_CODE });
    } finally {
      await endPool(pool);
    }
  });

  it(
    'are closed before the container stops, so Postgres has no connection to end',
    async () => {
      const { authDatabasePool } = await import('../../src/auth/auth.js');
      const poolList = [new Pool({ connectionString: databaseUrl }), authDatabasePool];
      const errorList: Error[] = [];
      await Promise.all(poolList.map((pool) => openIdleClientWithSlowClose(pool, errorList)));
      const allClientsClosed = Promise.all(poolList.map(waitForClosedClient));

      await stopIntegrationApp({ container, poolList });
      await allClientsClosed;

      expect(errorList).toEqual([]);
    },
    BOOT_TIMEOUT_MS,
  );
});

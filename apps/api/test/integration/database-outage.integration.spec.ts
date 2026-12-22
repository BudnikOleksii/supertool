import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { StartedTestContainer } from 'testcontainers';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { ApiBuild } from '../helpers/build-api.js';

import { buildApi } from '../helpers/build-api.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const HEALTH_PATH = '/api/v1/health';
const SIGN_IN_PATH = '/api/v1/auth/sign-in/email';
const TRUSTED_ORIGIN = 'http://localhost:3000';
const DATABASE_PASSWORD = 'outage-spec-database-password';
const OPERATOR = { email: 'operator@example.com', password: 'outage-spec-operator-password' };
const POOL_ERROR_CONTEXT = 'PostgreSQL pool error';
const PING_FAILED_CONTEXT = 'Database ping failed';
const REFUSED_CONNECTION_CAUSE = 'not currently accepting connections';
const COMPLETE_JSON_LINE_PATTERN = /^\{.*(?=\n)/gmu;
const BOTH_POOLS_CONNECTION_COUNT = 2;
const POLL_INTERVAL_MS = 50;
const START_TIMEOUT_MS = 60_000;
const LOG_TIMEOUT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 10_000;
const STOP_TIMEOUT_MS = 10_000;

const END_CONNECTIONS_QUERY = `
  SELECT pg_terminate_backend(pid) AS "isEnded"
  FROM pg_stat_activity
  WHERE datname = 'test' AND backend_type = 'client backend'
`;

interface LogLine {
  context?: string;
  pool?: string;
  err?: { message: string; stack: string };
}

let container: StartedTestContainer | undefined = undefined;
let adminPool: Pool | undefined = undefined;
let apiBuild: ApiBuild | undefined = undefined;
let apiProcess: ChildProcessWithoutNullStreams | undefined = undefined;
let baseUrl = '';
let standardOutput = '';
let errorOutput = '';

const queryAsAdmin = async (query: string): Promise<{ isEnded?: boolean }[]> => {
  if (adminPool === undefined) {
    throw new Error('the admin pool is not open');
  }
  const { rows } = await adminPool.query<{ isEnded?: boolean }>(query);

  return rows;
};

const setDatabasePassword = async (databaseUrl: string): Promise<void> => {
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(`ALTER ROLE test PASSWORD '${DATABASE_PASSWORD}'`);
  } finally {
    await pool.end();
  }
};

const buildUrlWithNewPassword = (databaseUrl: string, database: string): string => {
  const url = new URL(databaseUrl);
  url.password = DATABASE_PASSWORD;
  url.pathname = `/${database}`;

  return url.toString();
};

const getFreePort = async (): Promise<number> => {
  const server = createServer();
  server.listen(0);
  await once(server, 'listening');
  const address = server.address();
  server.close();
  await once(server, 'close');
  if (address === null || typeof address === 'string') {
    throw new Error('expected a TCP address');
  }

  return address.port;
};

const checkHasExited = (): boolean =>
  apiProcess === undefined || apiProcess.exitCode !== null || apiProcess.signalCode !== null;

const waitUntil = async (
  description: string,
  timeout: number,
  checkIsDone: () => boolean | Promise<boolean>,
): Promise<void> => {
  try {
    await vi.waitUntil(
      async () => {
        const isDone = await checkIsDone();
        if (!isDone && checkHasExited()) {
          throw new Error(`the API exited with code ${apiProcess?.exitCode}`);
        }
        return isDone;
      },
      { timeout, interval: POLL_INTERVAL_MS },
    );
  } catch (error) {
    throw new Error(`failed to wait for ${description}: ${String(error)}\n${errorOutput}`, {
      cause: error,
    });
  }
};

const getLogLineList = (context: string): LogLine[] =>
  (standardOutput.match(COMPLETE_JSON_LINE_PATTERN) ?? [])
    .map((line) => JSON.parse(line) as LogLine)
    .filter((line) => line.context === context);

const fetchHealth = async (): Promise<Response> =>
  fetch(`${baseUrl}${HEALTH_PATH}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

const signInAsOperator = async (): Promise<Response> =>
  fetch(`${baseUrl}${SIGN_IN_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: TRUSTED_ORIGIN },
    body: JSON.stringify(OPERATOR),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

const checkIsHealthy = async (): Promise<boolean> => {
  try {
    const response = await fetchHealth();
    return response.status === HTTP_STATUS_CODE.Ok;
  } catch {
    return false;
  }
};

const startApi = async (outputDirectory: string, databaseUrl: string): Promise<void> => {
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;
  apiProcess = spawn(process.execPath, [join(outputDirectory, 'main.js')], {
    env: {
      NODE_ENV: 'production',
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: 'database-outage-spec-secret',
      BETTER_AUTH_URL: baseUrl,
      AUTH_TRUSTED_ORIGINS: TRUSTED_ORIGIN,
      SEED_OPERATOR_EMAIL: OPERATOR.email,
      SEED_OPERATOR_PASSWORD: OPERATOR.password,
    },
  });
  apiProcess.stdout.setEncoding('utf8').on('data', (chunk: string) => {
    standardOutput += chunk;
  });
  apiProcess.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    errorOutput += chunk;
  });
  await waitUntil('the first healthy answer', START_TIMEOUT_MS, checkIsHealthy);
};

const stopApi = async (): Promise<void> => {
  if (apiProcess === undefined || checkHasExited()) {
    return;
  }
  const exitPromise = once(apiProcess, 'exit');
  const killTimer = setTimeout(() => apiProcess?.kill('SIGKILL'), STOP_TIMEOUT_MS);
  apiProcess.kill('SIGTERM');
  await exitPromise;
  clearTimeout(killTimer);
};

const expectBothPoolsServe = async (): Promise<void> => {
  const signInResponse = await signInAsOperator();
  expect(signInResponse.status).toBe(HTTP_STATUS_CODE.Ok);
  const healthResponse = await fetchHealth();
  expect(healthResponse.status).toBe(HTTP_STATUS_CODE.Ok);
};

const endConnections = async (): Promise<number> => {
  const previousCount = getLogLineList(POOL_ERROR_CONTEXT).length;
  const rowList = await queryAsAdmin(END_CONNECTIONS_QUERY);
  const endedCount = rowList.filter((row) => row.isEnded).length;
  expect(endedCount).toBeGreaterThanOrEqual(BOTH_POOLS_CONNECTION_COUNT);

  await waitUntil(
    `${endedCount} pool errors`,
    LOG_TIMEOUT_MS,
    () => getLogLineList(POOL_ERROR_CONTEXT).length >= previousCount + endedCount,
  );

  return endedCount;
};

const expectDegradedHealth = async (): Promise<void> => {
  const response = await fetchHealth();
  expect(response.status).toBe(HTTP_STATUS_CODE.ServiceUnavailable);
  await expect(response.json()).resolves.toEqual({ status: 'degraded', database: 'down' });
};

const expectOnePingFailureWithCause = async (): Promise<void> => {
  await waitUntil(
    'the log line of the failed ping',
    LOG_TIMEOUT_MS,
    () => getLogLineList(PING_FAILED_CONTEXT).length > 0,
  );
  const lineList = getLogLineList(PING_FAILED_CONTEXT);
  expect(lineList).toHaveLength(1);
  expect(lineList[0]?.err?.message).toContain(REFUSED_CONNECTION_CAUSE);
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const initialUrl = buildDatabaseUrl(container);
  await setDatabasePassword(initialUrl);
  adminPool = new Pool({
    connectionString: buildUrlWithNewPassword(initialUrl, 'postgres'),
    query_timeout: REQUEST_TIMEOUT_MS,
  });
  apiBuild = await buildApi();
  await startApi(apiBuild.outputDirectory, buildUrlWithNewPassword(initialUrl, 'test'));
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  try {
    await stopApi();
  } finally {
    try {
      await stopIntegrationApp({ container, poolList: [adminPool] });
    } finally {
      await apiBuild?.remove();
    }
  }
}, BOOT_TIMEOUT_MS);

describe('the built API when its database goes away', () => {
  it(
    'keeps running and logs one error per connection when Postgres ends the idle ones',
    async () => {
      const previousCount = getLogLineList(POOL_ERROR_CONTEXT).length;
      await expectBothPoolsServe();

      const endedCount = await endConnections();
      const response = await fetchHealth();

      expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
      expect(checkHasExited()).toBe(false);
      const lineList = getLogLineList(POOL_ERROR_CONTEXT).slice(previousCount);
      expect(lineList).toHaveLength(endedCount);
      expect(new Set(lineList.map((line) => line.pool))).toEqual(new Set(['main', 'auth']));
    },
    BOOT_TIMEOUT_MS,
  );

  it(
    'answers 503 and logs the cause during the outage, then recovers in the same process',
    async () => {
      await expectBothPoolsServe();
      try {
        await queryAsAdmin('ALTER DATABASE test ALLOW_CONNECTIONS false');
        await endConnections();
        await expectDegradedHealth();
        await expectOnePingFailureWithCause();
      } finally {
        await queryAsAdmin('ALTER DATABASE test ALLOW_CONNECTIONS true');
      }

      await expectBothPoolsServe();
      expect(checkHasExited()).toBe(false);
    },
    BOOT_TIMEOUT_MS,
  );

  it('writes neither the connection string nor a password to its output', () => {
    const output = `${standardOutput}${errorOutput}`;

    expect(getLogLineList(POOL_ERROR_CONTEXT).length).toBeGreaterThan(0);
    expect(getLogLineList(PING_FAILED_CONTEXT).length).toBeGreaterThan(0);
    expect(output).not.toContain(DATABASE_PASSWORD);
    expect(output).not.toContain(OPERATOR.password);
    expect(output).not.toContain('postgres://');
  });
});

import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { ApiProcess } from '../helpers/api-process.js';
import type { ApiBuild } from '../helpers/build-api.js';

import { REQUEST_TIMEOUT_MS, startApiProcess } from '../helpers/api-process.js';
import { buildApi } from '../helpers/build-api.js';
import { endPool } from '../helpers/end-pool.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const DATABASE_PASSWORD = 'outage-spec-database-password';
const OPERATOR = { email: 'operator@example.com', password: 'outage-spec-operator-password' };
const POOL_ERROR_CONTEXT = 'PostgreSQL pool error';
const PING_FAILED_CONTEXT = 'Database ping failed';
const ADMIN_SHUTDOWN_CODE = '57P01';
const HEALTH_URL = '/api/v1/health';
const REFUSED_CONNECTION_CAUSE = 'not currently accepting connections';
const BOTH_POOLS_CONNECTION_COUNT = 2;
const LOG_TIMEOUT_MS = 10_000;

const END_CONNECTIONS_QUERY = `
  SELECT pg_terminate_backend(pid) AS "isEnded"
  FROM pg_stat_activity
  WHERE datname = 'test' AND backend_type = 'client backend'
`;

interface LogLine {
  context?: string;
  pool?: string;
  err?: { type: string; message: string; stack: string; code?: string; client?: unknown };
  req?: { id: number; url: string };
  res?: { statusCode: number };
  responseTime?: number;
}

let container: StartedTestContainer | undefined = undefined;
let adminPool: Pool | undefined = undefined;
let apiBuild: ApiBuild | undefined = undefined;
let apiProcess: ApiProcess | undefined = undefined;

const getApiProcess = (): ApiProcess => {
  if (apiProcess === undefined) {
    throw new Error('the API process has not been started');
  }

  return apiProcess;
};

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
    await endPool(pool);
  }
};

const buildUrlWithNewPassword = (databaseUrl: string, database: string): string => {
  const url = new URL(databaseUrl);
  url.password = DATABASE_PASSWORD;
  url.pathname = `/${database}`;

  return url.toString();
};

const getLogLineList = (context: string): LogLine[] =>
  getApiProcess()
    .getLogLineList<LogLine>()
    .filter((line) => line.context === context);

const expectBothPoolsServe = async (): Promise<void> => {
  const signInResponse = await getApiProcess().signInAsOperator();
  expect(signInResponse.status).toBe(HTTP_STATUS_CODE.Ok);
  const healthResponse = await getApiProcess().fetchHealth();
  expect(healthResponse.status).toBe(HTTP_STATUS_CODE.Ok);
};

const endConnections = async (): Promise<number> => {
  const previousCount = getLogLineList(POOL_ERROR_CONTEXT).length;
  const rowList = await queryAsAdmin(END_CONNECTIONS_QUERY);
  const endedCount = rowList.filter((row) => row.isEnded).length;
  expect(endedCount).toBeGreaterThanOrEqual(BOTH_POOLS_CONNECTION_COUNT);

  await getApiProcess().waitUntil(
    `${endedCount} pool errors`,
    LOG_TIMEOUT_MS,
    () => getLogLineList(POOL_ERROR_CONTEXT).length >= previousCount + endedCount,
  );

  return endedCount;
};

const expectErrorWithoutClient = ({ err }: LogLine): void => {
  expect(err).toMatchObject({
    type: 'DatabaseError',
    code: ADMIN_SHUTDOWN_CODE,
    message: expect.stringMatching(/./u),
    stack: expect.stringMatching(/./u),
  });
  expect(err).not.toHaveProperty('client');
};

const expectNoRequest = ({ pool, req }: LogLine): void => {
  expect({ pool, req }).toEqual({ pool, req: undefined });
};

const expectDegradedHealth = async (): Promise<void> => {
  const response = await getApiProcess().fetchHealth();
  expect(response.status).toBe(HTTP_STATUS_CODE.ServiceUnavailable);
  await expect(response.json()).resolves.toEqual({ status: 'degraded', database: 'down' });
};

const expectOnePingFailureWithCause = async (): Promise<void> => {
  await getApiProcess().waitUntil(
    'the log line of the failed ping',
    LOG_TIMEOUT_MS,
    () => getLogLineList(PING_FAILED_CONTEXT).length > 0,
  );
  const lineList = getLogLineList(PING_FAILED_CONTEXT);
  expect(lineList).toHaveLength(1);
  expect(lineList[0]?.err?.message).toContain(REFUSED_CONNECTION_CAUSE);
};

const getRequestLine = (requestId: number | undefined): LogLine | undefined =>
  getApiProcess()
    .getLogLineList<LogLine>()
    .find((line) => line.responseTime !== undefined && line.req?.id === requestId);

const expectPingFailureNamesItsRequest = async (): Promise<void> => {
  const pingFailureRequest = getLogLineList(PING_FAILED_CONTEXT)[0]?.req;
  expect(pingFailureRequest?.url).toBe(HEALTH_URL);

  await getApiProcess().waitUntil(
    'the request line of the failed ping',
    LOG_TIMEOUT_MS,
    () => getRequestLine(pingFailureRequest?.id) !== undefined,
  );
  expect(getRequestLine(pingFailureRequest?.id)).toMatchObject({
    req: { url: HEALTH_URL },
    res: { statusCode: HTTP_STATUS_CODE.ServiceUnavailable },
  });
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
  apiProcess = await startApiProcess({
    outputDirectory: apiBuild.outputDirectory,
    nodeEnv: 'production',
    databaseUrl: buildUrlWithNewPassword(initialUrl, 'test'),
    operator: OPERATOR,
  });
  await apiProcess.waitUntilHealthy();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  try {
    await apiProcess?.stop();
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
      const response = await getApiProcess().fetchHealth();

      expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
      expect(getApiProcess().checkHasExited()).toBe(false);
      const lineList = getLogLineList(POOL_ERROR_CONTEXT).slice(previousCount);
      expect(lineList).toHaveLength(endedCount);
      expect(new Set(lineList.map((line) => line.pool))).toEqual(new Set(['main', 'auth']));
      lineList.forEach((line) => {
        expectErrorWithoutClient(line);
        expectNoRequest(line);
      });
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
        await expectPingFailureNamesItsRequest();
      } finally {
        await queryAsAdmin('ALTER DATABASE test ALLOW_CONNECTIONS true');
      }

      await expectBothPoolsServe();
      expect(getApiProcess().checkHasExited()).toBe(false);
    },
    BOOT_TIMEOUT_MS,
  );

  it('writes neither the connection string nor a password to its output', () => {
    const output = getApiProcess().getOutput();

    expect(getLogLineList(POOL_ERROR_CONTEXT).length).toBeGreaterThan(0);
    expect(getLogLineList(PING_FAILED_CONTEXT).length).toBeGreaterThan(0);
    expect(output).not.toContain(DATABASE_PASSWORD);
    expect(output).not.toContain(OPERATOR.password);
    expect(output).not.toContain('postgres://');
  });
});

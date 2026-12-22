import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { createHttpClient } from '../helpers/http-client.js';
import {
  bootIntegrationApp,
  configureTestEnvironment,
  stopIntegrationApp,
} from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const HEALTH_PATH = '/api/v1/health';

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const { getJson } = createHttpClient(() => baseUrl);

describe('health endpoint against a real database', () => {
  beforeAll(async () => {
    container = await startPostgresContainer();
    const databaseUrl = buildDatabaseUrl(container);
    configureTestEnvironment(databaseUrl);
    await runMigrations(databaseUrl);
    ({ app, baseUrl } = await bootIntegrationApp());
  }, BOOT_TIMEOUT_MS);

  afterAll(async () => {
    await stopIntegrationApp({ app, container });
  });

  it('answers 200 with the ok report while the database is reachable', async () => {
    const response = await getJson(HEALTH_PATH);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    await expect(response.json()).resolves.toEqual({ status: 'ok', database: 'up' });
  });

  it(
    'answers 503 with the degraded report after the database goes away',
    async () => {
      const healthyResponse = await getJson(HEALTH_PATH);
      expect(healthyResponse.status).toBe(HTTP_STATUS_CODE.Ok);

      await container?.stop();
      const response = await getJson(HEALTH_PATH);

      expect(response.status).toBe(HTTP_STATUS_CODE.ServiceUnavailable);
      await expect(response.json()).resolves.toEqual({ status: 'degraded', database: 'down' });
    },
    BOOT_TIMEOUT_MS,
  );
});

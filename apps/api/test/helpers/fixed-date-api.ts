import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { vi } from 'vitest';

import type { DueTransactionsService } from '../../src/modules/recurring-transactions/due-transactions.service.js';

import { createAuthClient } from './auth-client.js';
import { createHttpClient } from './http-client.js';
import {
  bootIntegrationApp,
  configureTestEnvironment,
  stopIntegrationApp,
} from './integration-app.js';
import { buildDatabaseUrl, runMigrations, startPostgresContainer } from './postgres-container.js';

export const TIME_ZONE = 'Europe/Kyiv';
export const STORED_ON = '2026-12-28T10:00:00Z';
export const TEST_APPLICATION_NAME = 'fixed-date-spec';

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let databaseUrl = '';
let baseUrl = '';

export const httpClient = createHttpClient(() => baseUrl);
export const authClient = createAuthClient(httpClient);

export const getDatabaseUrl = (): string => databaseUrl;

export const fixDate = (): void => {
  vi.useFakeTimers({ now: new Date(STORED_ON), toFake: ['Date'] });
};

export const setMoment = (moment: string): void => {
  vi.setSystemTime(new Date(moment));
};

export const requirePool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }

  return pool;
};

export const requireApp = (): INestApplication => {
  if (!app) {
    throw new Error('the app is not booted');
  }

  return app;
};

export const stopApi = async (): Promise<void> => {
  await app?.close();
  app = undefined;
};

export const startApi = async (moment: string): Promise<void> => {
  await stopApi();
  vi.resetModules();
  vi.setSystemTime(new Date(moment));
  ({ app, baseUrl } = await bootIntegrationApp());
};

const stopTimerOfApi = async (): Promise<void> => {
  const { DueTransactionsScheduler } =
    await import('../../src/modules/recurring-transactions/due-transactions.scheduler.js');

  await requireApp().get(DueTransactionsScheduler).beforeApplicationShutdown();
};

export const startApiWithoutTimer = async (moment: string): Promise<void> => {
  await startApi(moment);
  await stopTimerOfApi();
};

export const runCheckOf = async (service: DueTransactionsService, moment: string): Promise<void> =>
  service.createDueTransactions({ now: new Date(moment), signal: new AbortController().signal });

export const runCheck = async (moment: string): Promise<void> => {
  const booted =
    await import('../../src/modules/recurring-transactions/due-transactions.service.js');

  await runCheckOf(requireApp().get(booted.DueTransactionsService), moment);
};

export const startDatabase = async (): Promise<void> => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  process.env.APP_TIME_ZONE = TIME_ZONE;
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl, application_name: TEST_APPLICATION_NAME });
  fixDate();
};

export const stopDatabase = async (): Promise<void> => {
  vi.useRealTimers();
  await stopIntegrationApp({ app, container, poolList: [pool] });
};

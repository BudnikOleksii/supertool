import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import type { StartedTestContainer } from 'testcontainers';

import { Test } from '@nestjs/testing';

import { endPool } from './end-pool.js';

interface StopIntegrationAppOptions {
  app?: INestApplication | undefined;
  container?: StartedTestContainer | undefined;
  poolList?: (Pool | undefined)[] | undefined;
}

export const stopIntegrationApp = async ({
  app,
  container,
  poolList = [],
}: StopIntegrationAppOptions): Promise<void> => {
  const appResultList = await Promise.allSettled([app?.close()]);
  const poolResultList = await Promise.allSettled(poolList.map((pool) => pool && endPool(pool)));
  const containerResultList = await Promise.allSettled([container?.stop()]);

  const firstFailure = [...appResultList, ...poolResultList, ...containerResultList].find(
    (result) => result.status === 'rejected',
  );

  if (firstFailure) {
    throw firstFailure.reason;
  }
};

export const configureTestEnvironment = (databaseUrl: string): void => {
  process.env.DATABASE_URL = databaseUrl;
  process.env.BETTER_AUTH_SECRET = 'integration-test-secret';
  process.env.AUTH_RATE_LIMIT_DISABLED = 'true';
};

export const bootIntegrationApp = async (): Promise<{
  app: INestApplication;
  baseUrl: string;
}> => {
  const { AppModule } = await import('../../src/app/app.module.js');
  const { configureAppRouting } = await import('../../src/app/configure-app-routing.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ bodyParser: false });
  configureAppRouting(app);
  await app.listen(0);
  const baseUrl = await app.getUrl();

  return { app, baseUrl };
};

import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { ApiProcess, Operator } from './api-process.js';
import type { ApiBuild } from './build-api.js';

import { REQUEST_TIMEOUT_MS, startApiProcess } from './api-process.js';
import { extractSessionCookie } from './auth-client.js';
import { buildApi } from './build-api.js';
import { stopIntegrationApp } from './integration-app.js';
import { buildDatabaseUrl, startPostgresContainer } from './postgres-container.js';

interface BuiltApi {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  getApiProcess: () => ApiProcess;
  queryAsAdmin: (query: string) => Promise<void>;
  runWithoutTable: <Result>(table: string, run: () => Promise<Result>) => Promise<Result>;
  signIn: () => Promise<string>;
}

export const createBuiltApi = (operator: Operator): BuiltApi => {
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

  const queryAsAdmin = async (query: string): Promise<void> => {
    if (adminPool === undefined) {
      throw new Error('the admin pool is not open');
    }
    await adminPool.query(query);
  };

  return {
    getApiProcess,
    queryAsAdmin,
    start: async () => {
      container = await startPostgresContainer();
      const databaseUrl = buildDatabaseUrl(container);
      adminPool = new Pool({ connectionString: databaseUrl, query_timeout: REQUEST_TIMEOUT_MS });
      apiBuild = await buildApi();
      apiProcess = await startApiProcess({
        outputDirectory: apiBuild.outputDirectory,
        nodeEnv: 'development',
        databaseUrl,
        operator,
      });
      await apiProcess.waitUntilHealthy();
    },
    stop: async () => {
      try {
        await apiProcess?.stop();
      } finally {
        try {
          await stopIntegrationApp({ container, poolList: [adminPool] });
        } finally {
          await apiBuild?.remove();
        }
      }
    },
    runWithoutTable: async (table, run) => {
      await queryAsAdmin(`ALTER TABLE ${table} RENAME TO hidden_table`);
      try {
        return await run();
      } finally {
        await queryAsAdmin(`ALTER TABLE hidden_table RENAME TO ${table}`);
      }
    },
    signIn: async () => {
      const response = await getApiProcess().signInAsOperator();
      if (response.status !== HTTP_STATUS_CODE.Ok) {
        throw new Error(`the sign-in was answered with ${response.status}`);
      }

      return extractSessionCookie(response);
    },
  };
};

export const buildSessionSecretMap = (sessionCookie: string): Record<string, string> => {
  const encodedSession = sessionCookie.slice(sessionCookie.indexOf('=') + 1);
  const decodedSession = decodeURIComponent(encodedSession);
  const [token = ''] = decodedSession.split('.');
  if (token === '') {
    throw new Error('expected a session token in the cookie');
  }

  return { encodedSession, decodedSession, token };
};

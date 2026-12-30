import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ApiBuild } from '../helpers/build-api.js';

import { loadSeedData } from '../../src/database/seeds/load-seed-data.js';
import { convertAmountToString } from '../../src/shared/transaction-import/convert-amount.js';
import { startApiProcess } from '../helpers/api-process.js';
import { buildApi } from '../helpers/build-api.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const TEST_TIMEOUT_MS = 60_000;
const SEED_DATA_DIR = 'src/database/data';
const REFUSAL_CODE = '22P02';
const OPERATOR = { email: 'distinctive.operator@example.com', password: 'failed-start-password' };

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let apiBuild: ApiBuild | undefined = undefined;
let databaseUrl = '';

const getOutputDirectory = (): string => {
  if (apiBuild === undefined) {
    throw new Error('the API has not been built');
  }

  return apiBuild.outputDirectory;
};

const getSeedValueList = (): string[] => {
  const recordList = loadSeedData(SEED_DATA_DIR);

  return [
    ...new Set(
      recordList.flatMap(({ Amount, Category, Subcategory }) => [
        convertAmountToString(Amount),
        Category,
        Subcategory ?? '',
      ]),
    ),
  ].filter((value) => value !== '');
};

beforeAll(async () => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  await pool.query(`
    CREATE FUNCTION refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'refused by the test: "%"', NEW.amount
        USING ERRCODE = '${REFUSAL_CODE}', DETAIL = 'Failing row contains ' || NEW::text;
    END $$;
    CREATE TRIGGER refuse_row BEFORE INSERT ON transactions
    FOR EACH ROW EXECUTE FUNCTION refuse_row();`);
  apiBuild = await buildApi();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  try {
    await stopIntegrationApp({ container, poolList: [pool] });
  } finally {
    await apiBuild?.remove();
  }
}, BOOT_TIMEOUT_MS);

describe('a start that fails in the database', { timeout: TEST_TIMEOUT_MS }, () => {
  it.each(['main.js', 'seed.js'] as const)(
    'ends %s with the message and the code of the database, and no value',
    async (entryFile) => {
      const seedValueList = getSeedValueList();
      expect(seedValueList.length).toBeGreaterThan(1);
      const apiProcess = await startApiProcess({
        outputDirectory: getOutputDirectory(),
        nodeEnv: 'development',
        databaseUrl,
        operator: OPERATOR,
        entryFile,
      });

      const exitCode = await apiProcess.waitForExitCode().finally(apiProcess.stop);

      expect(exitCode).toBe(1);
      const output = apiProcess.getOutput();
      expect(output).toContain(`caused by: refused by the test: [Redacted] (code ${REFUSAL_CODE})`);
      expect(output).not.toContain(OPERATOR.email);
      expect(seedValueList.filter((value) => output.includes(value))).toEqual([]);
    },
  );
});

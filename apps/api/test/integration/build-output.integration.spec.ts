import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ApiBuild } from '../helpers/build-api.js';

import { parseEnv } from '../../src/app/env.schema.js';
import { buildApi } from '../helpers/build-api.js';
import { BOOT_TIMEOUT_MS, MIGRATIONS_FOLDER } from '../helpers/postgres-container.js';

const JOURNAL_PATH = 'meta/_journal.json';
const SEED_DATA_FOLDER = resolve(process.cwd(), 'src/database/data');
const START_TIMEOUT_MS = 20_000;
const VALID_ENVIRONMENT = {
  NODE_ENV: 'production',
  PORT: '3001',
  DATABASE_URL: 'postgres://nobody:nobody@127.0.0.1:1/unreachable',
  BETTER_AUTH_SECRET: 'build-output-spec-secret',
  BETTER_AUTH_URL: 'http://localhost:3001',
  AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
  SEED_OPERATOR_PASSWORD: 'operator-password',
};
const REFUSED_VARIABLE_LIST: [name: string, value: string][] = [
  ['AUTH_RATE_LIMIT_DISABLED', 'true'],
  ['APP_TIME_ZONE', 'Mars/Base'],
];

const execFileAsync = promisify(execFile);

let apiBuild: ApiBuild | undefined = undefined;
let outputDirectory = '';

const getSqlFileSet = async (directory: string): Promise<Set<string>> => {
  const fileList = await readdir(directory);

  return new Set(fileList.filter((file) => file.endsWith('.sql')));
};

const getFileHashMap = async (directory: string): Promise<Map<string, string>> => {
  const entryList = await readdir(directory, { recursive: true, withFileTypes: true });
  const fileList = entryList.filter((entry) => entry.isFile() && !entry.name.startsWith('.'));
  const fileHashList = await Promise.all(
    fileList.map(async (file): Promise<[string, string]> => {
      const filePath = join(file.parentPath, file.name);
      const content = await readFile(filePath);

      return [relative(directory, filePath), createHash('sha256').update(content).digest('hex')];
    }),
  );

  return new Map(fileHashList);
};

beforeAll(async () => {
  apiBuild = await buildApi();
  ({ outputDirectory } = apiBuild);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await apiBuild?.remove();
});

describe('API build output', () => {
  it('holds every SQL migration of the source folder', async () => {
    const sourceFileSet = await getSqlFileSet(MIGRATIONS_FOLDER);
    const builtFileSet = await getSqlFileSet(join(outputDirectory, 'database/migrations'));

    expect(sourceFileSet.size).toBeGreaterThan(0);
    expect(builtFileSet).toEqual(sourceFileSet);
  });

  it('holds the migration journal unchanged', async () => {
    const sourceJournal = await readFile(join(MIGRATIONS_FOLDER, JOURNAL_PATH), 'utf8');
    const builtJournal = await readFile(
      join(outputDirectory, 'database/migrations', JOURNAL_PATH),
      'utf8',
    );

    expect(builtJournal).toBe(sourceJournal);
  });

  it('holds every seed data file of the source folder unchanged', async () => {
    const sourceFileHashMap = await getFileHashMap(SEED_DATA_FOLDER);
    const builtFileHashMap = await getFileHashMap(join(outputDirectory, 'database/data'));

    expect(sourceFileHashMap.size).toBeGreaterThan(0);
    expect(builtFileHashMap).toEqual(sourceFileHashMap);
  });

  it('places the entry point next to the database folder', async () => {
    await expect(access(join(outputDirectory, 'main.js'))).resolves.toBeUndefined();
  });

  it('is started below with an environment that is valid without the refused value', () => {
    expect(() => parseEnv(VALID_ENVIRONMENT)).not.toThrow();
  });

  it.each(REFUSED_VARIABLE_LIST)(
    'does not start in production with %s=%s',
    async (name, value) => {
      const startPromise = execFileAsync(process.execPath, [join(outputDirectory, 'main.js')], {
        env: { ...VALID_ENVIRONMENT, [name]: value },
        timeout: START_TIMEOUT_MS,
      });

      await expect(startPromise).rejects.toMatchObject({
        code: expect.any(Number),
        stderr: expect.stringContaining(name),
      });
    },
    BOOT_TIMEOUT_MS,
  );
});

import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BOOT_TIMEOUT_MS, MIGRATIONS_FOLDER } from '../helpers/postgres-container.js';

const TEMPORARY_ROOT = resolve(process.cwd(), 'node_modules/.tmp');
const NEST_CLI_PATH = resolve(process.cwd(), 'node_modules/@nestjs/cli/bin/nest.js');
const JOURNAL_PATH = 'meta/_journal.json';
const BUILD_TSCONFIG = {
  extends: '../../../tsconfig.build.json',
  compilerOptions: { outDir: './dist' },
};
const START_TIMEOUT_MS = 20_000;
const REFUSED_ENVIRONMENT = {
  NODE_ENV: 'production',
  AUTH_RATE_LIMIT_DISABLED: 'true',
  PORT: '3001',
  DATABASE_URL: 'postgres://nobody:nobody@127.0.0.1:1/unreachable',
  BETTER_AUTH_SECRET: 'build-output-spec-secret',
  BETTER_AUTH_URL: 'http://localhost:3001',
  AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
  SEED_OPERATOR_PASSWORD: 'operator-password',
};

const execFileAsync = promisify(execFile);

let temporaryDirectory: string | undefined = undefined;
let outputDirectory = '';

const getSqlFileSet = async (directory: string): Promise<Set<string>> => {
  const fileList = await readdir(directory);

  return new Set(fileList.filter((file) => file.endsWith('.sql')));
};

const buildApi = async (directory: string): Promise<string> => {
  const tsconfigPath = join(directory, 'tsconfig.json');
  await writeFile(tsconfigPath, JSON.stringify(BUILD_TSCONFIG));
  await execFileAsync(process.execPath, [NEST_CLI_PATH, 'build', '--path', tsconfigPath]);

  return join(directory, 'dist');
};

beforeAll(async () => {
  await mkdir(TEMPORARY_ROOT, { recursive: true });
  temporaryDirectory = await mkdtemp(join(TEMPORARY_ROOT, 'api-build-'));
  outputDirectory = await buildApi(temporaryDirectory);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  if (temporaryDirectory !== undefined) {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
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

  it('places the entry point next to the database folder', async () => {
    await expect(access(join(outputDirectory, 'main.js'))).resolves.toBeUndefined();
  });

  it(
    'does not start in production with the auth rate limit disabled',
    async () => {
      const startPromise = execFileAsync(process.execPath, [join(outputDirectory, 'main.js')], {
        env: REFUSED_ENVIRONMENT,
        timeout: START_TIMEOUT_MS,
      });

      await expect(startPromise).rejects.toMatchObject({
        code: expect.any(Number),
        stderr: expect.stringContaining('AUTH_RATE_LIMIT_DISABLED'),
      });
    },
    BOOT_TIMEOUT_MS,
  );
});

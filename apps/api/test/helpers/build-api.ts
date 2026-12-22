import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const TEMPORARY_ROOT = resolve(process.cwd(), 'node_modules/.tmp');
const NEST_CLI_PATH = resolve(process.cwd(), 'node_modules/@nestjs/cli/bin/nest.js');
const BUILD_TSCONFIG = {
  extends: '../../../tsconfig.build.json',
  compilerOptions: { outDir: './dist' },
};

export interface ApiBuild {
  outputDirectory: string;
  remove: () => Promise<void>;
}

const execFileAsync = promisify(execFile);

export const buildApi = async (): Promise<ApiBuild> => {
  await mkdir(TEMPORARY_ROOT, { recursive: true });
  const directory = await mkdtemp(join(TEMPORARY_ROOT, 'api-build-'));
  const remove = async (): Promise<void> => rm(directory, { recursive: true, force: true });

  try {
    const tsconfigPath = join(directory, 'tsconfig.json');
    await writeFile(tsconfigPath, JSON.stringify(BUILD_TSCONFIG));
    await execFileAsync(process.execPath, [NEST_CLI_PATH, 'build', '--path', tsconfigPath]);
  } catch (error) {
    await remove();
    throw error;
  }

  return { outputDirectory: join(directory, 'dist'), remove };
};

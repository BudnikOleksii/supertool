import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { SEED_DATA_FILE_NAME } from '../../src/database/seeds/load-seed-data';

const TEMPORARY_ROOT = resolve(process.cwd(), 'node_modules/.tmp');

export interface SeedDataDir {
  dataDir: string;
  remove: () => Promise<void>;
}

export const createSeedDataDir = async (content: unknown): Promise<SeedDataDir> => {
  await mkdir(TEMPORARY_ROOT, { recursive: true });
  const dataDir = await mkdtemp(join(TEMPORARY_ROOT, 'seed-data-'));
  await writeFile(join(dataDir, SEED_DATA_FILE_NAME), JSON.stringify(content));

  return { dataDir, remove: () => rm(dataDir, { recursive: true, force: true }) };
};

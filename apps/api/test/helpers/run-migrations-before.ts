import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { runMigrations } from '../../src/database/run-migrations.js';
import { MIGRATIONS_FOLDER } from './postgres-container.js';

interface RunMigrationsBeforeInput {
  databaseUrl: string;
  tag: string;
}

const TEMPORARY_ROOT = resolve(process.cwd(), 'node_modules/.tmp');
const JOURNAL_PATH = 'meta/_journal.json';

const cutJournalBefore = async (migrationsFolder: string, tag: string): Promise<void> => {
  const journalPath = join(migrationsFolder, JOURNAL_PATH);
  const journal = JSON.parse(await readFile(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const migrationIndex = journal.entries.findIndex((entry) => entry.tag === tag);

  if (migrationIndex <= 0) {
    throw new Error(`no migration comes before ${tag}`);
  }

  await writeFile(
    journalPath,
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, migrationIndex) }),
  );
};

export const runMigrationsBefore = async ({
  databaseUrl,
  tag,
}: RunMigrationsBeforeInput): Promise<void> => {
  await mkdir(TEMPORARY_ROOT, { recursive: true });
  const migrationsFolder = await mkdtemp(join(TEMPORARY_ROOT, 'migrations-'));

  try {
    await cp(MIGRATIONS_FOLDER, migrationsFolder, { recursive: true });
    await cutJournalBefore(migrationsFolder, tag);
    await runMigrations({ databaseUrl, migrationsFolder });
  } finally {
    await rm(migrationsFolder, { recursive: true, force: true });
  }
};

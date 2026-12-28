import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { getRuntimePaths, getWorktreePath, resolveMainRoot } from './afk-loop.mjs';
import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { getUtcDate, readLogEntryList } from './run-log.mjs';
import { buildReport, buildSnapshot, buildStoryReport } from './stats-report.mjs';
import { collectUsage, getProjectsDir, readRecordList, RETENTION_DAYS } from './usage-store.mjs';

const USAGE = `usage: pnpm afk:stats collect
       pnpm afk:stats report [--days <n>] [--story <n>]
       pnpm afk:stats snapshot --out <file> [--days <n>]`;
const COMMAND = { COLLECT: 'collect', REPORT: 'report', SNAPSHOT: 'snapshot' };
const MS_PER_DAY = 86_400_000;
const TODAY_COUNT = 1;

// The paths of the store do not depend on the agent.
const createStatsContext = () => {
  const mainRoot = resolveMainRoot();
  const { logDir, statsDir } = getRuntimePaths(mainRoot, '');

  return {
    mainRoot,
    logDir,
    statsDir,
    projectsDir: getProjectsDir(),
    now: new Date(),
    getWorktreePath: (agent) => getWorktreePath(mainRoot, agent),
  };
};

const parseCommand = (argList) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      days: { type: 'string', default: String(RETENTION_DAYS) },
      story: { type: 'string' },
      out: { type: 'string' },
    },
  });
  const [command] = positionals;
  const isValid =
    Object.values(COMMAND).includes(command) &&
    (command === COMMAND.SNAPSHOT) === (values.out !== undefined) &&
    (command === COMMAND.REPORT || values.story === undefined);

  if (!isValid) {
    throw createUsageError(USAGE);
  }

  return { command, values, days: parseItemNumber(values.days, '--days') };
};

const readSource = ({ logDir, statsDir, now }, days) => ({
  entryList: readLogEntryList(logDir),
  recordList: readRecordList(statsDir),
  // Whole days: `--days 1` is today.
  since: new Date(Date.parse(getUtcDate(now)) - (days - TODAY_COUNT) * MS_PER_DAY),
  until: now,
});

const reportStory = (source, value) => {
  const number = parseItemNumber(value, '--story');
  const text = buildStoryReport({ ...source, number });

  if (text === null) {
    throw createRefusal('no-such-story', `the tick log has no paid tick of story #${number}`);
  }

  return text;
};

const writeSnapshot = (source, filePath) => {
  writeFileSync(filePath, buildSnapshot(source));

  return { ok: true, out: filePath };
};

export const main = async (argList, createCtx = createStatsContext) => {
  const { command, values, days } = parseCommand(argList);
  const ctx = createCtx();

  if (command === COMMAND.COLLECT) {
    return { output: { ok: true, ...collectUsage(ctx) } };
  }

  const source = readSource(ctx, days);

  if (command === COMMAND.SNAPSHOT) {
    return { output: writeSnapshot(source, values.out) };
  }

  return {
    output: values.story === undefined ? buildReport(source) : reportStory(source, values.story),
  };
};

if (import.meta.main) {
  await runCli(main);
}

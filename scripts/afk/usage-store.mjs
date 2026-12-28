import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { env, pid } from 'node:process';

import { FIRST_INDEX, ISO_DATE_LENGTH } from './constants.mjs';
import { getUtcDate, readLogEntryList } from './run-log.mjs';
import {
  countDenials,
  getTranscriptPath,
  listSessionIdList,
  readSessionUsage,
  toModelUsageList,
} from './session-usage.mjs';

/*
 * `.afk/stats/` (T-159): one JSON file per session, `<date>_<session id>.json`. The runners of
 * several roles write at the same time, and a file of its own needs no lock. The date in the name
 * is enough to delete the old ones.
 */

export const RETENTION_DAYS = 90;
export const RECORD_KIND = { TICK: 'tick', INTERACTIVE: 'interactive', REPLAY: 'replay' };
// `full` comes from the transcript, `result` only from the result of `claude -p`.
export const USAGE_SOURCE = { FULL: 'full', RESULT: 'result', UNKNOWN: 'unknown' };

const RECORD_EXTENSION = '.json';
const NAME_SEPARATOR = '_';
const MS_PER_DAY = 86_400_000;
const UNSAFE_PATH_CHARACTER_PATTERN = /[^A-Za-z0-9]/g;
const SESSION_ID_PATTERN = /^[\w-]+$/;
const EMPTY_LIST_LENGTH = 0;
const WORKTREE_INFIX = '--claude-worktrees-';
const AGENT_DIR_PREFIX = `${WORKTREE_INFIX}afk-`;
const REPLAY_INFIX = '-replay-';

export const getProjectsDir = () =>
  join(env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'projects');

// Claude Code names the directory of a project after its path.
export const getProjectDir = (projectsDir, rootPath) =>
  join(projectsDir, rootPath.replaceAll(UNSAFE_PATH_CHARACTER_PATTERN, '-'));

const listDirectory = (dirPath) => {
  try {
    return readdirSync(dirPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
};

const listRecordNameList = (statsDir) =>
  listDirectory(statsDir)
    .filter((fileName) => fileName.endsWith(RECORD_EXTENSION))
    .toSorted();

const getRecordName = ({ at, id }) =>
  `${at.slice(FIRST_INDEX, ISO_DATE_LENGTH)}${NAME_SEPARATOR}${id}${RECORD_EXTENSION}`;

const getOldestDate = (now) => getUtcDate(new Date(now.getTime() - RETENTION_DAYS * MS_PER_DAY));

export const pruneRecords = (statsDir, now) => {
  const oldestDate = getOldestDate(now);
  const oldNameList = listRecordNameList(statsDir).filter((fileName) => fileName < oldestDate);

  for (const fileName of oldNameList) {
    rmSync(join(statsDir, fileName), { force: true });
  }

  return oldNameList.length;
};

// Renamed into place, so a report never reads half a record.
const writeRecord = (statsDir, record) => {
  const filePath = join(statsDir, getRecordName(record));
  const draftPath = `${filePath}.${pid}`;

  mkdirSync(statsDir, { recursive: true });
  writeFileSync(draftPath, `${JSON.stringify(record)}\n`);
  renameSync(draftPath, filePath);
};

export const readRecordList = (statsDir) =>
  listRecordNameList(statsDir).map((fileName) =>
    JSON.parse(readFileSync(join(statsDir, fileName), 'utf8')),
  );

const readResultUsage = ({ modelUsage, permissionDenialList }) => ({
  usage: modelUsage === null ? USAGE_SOURCE.UNKNOWN : USAGE_SOURCE.RESULT,
  modelList: toModelUsageList(modelUsage),
  subagentList: null,
  deniedList: countDenials(
    permissionDenialList.map((denial) => ({ name: denial?.tool_name, input: denial?.tool_input })),
  ),
});

const readTickUsage = ({ projectDir, sessionId, resultUsage }) => {
  const usage = checkIsSessionId(sessionId)
    ? readSessionUsage({ projectDir, sessionId, modelUsage: resultUsage.modelUsage })
    : null;

  if (usage?.isRecognised !== true || usage.modelList.length === EMPTY_LIST_LENGTH) {
    return readResultUsage(resultUsage);
  }

  const { deniedList } = readResultUsage(resultUsage);

  return {
    usage: USAGE_SOURCE.FULL,
    turnCount: usage.turnCount,
    ...(usage.hasUnknownPrice === true ? { hasUnknownPrice: true } : {}),
    modelList: usage.modelList,
    subagentList: usage.subagentList,
    // The result knows the denials too, for the day the transcript names them in another way.
    deniedList: usage.deniedList.length === EMPTY_LIST_LENGTH ? deniedList : usage.deniedList,
  };
};

const checkIsSessionId = (value) => typeof value === 'string' && SESSION_ID_PATTERN.test(value);

export const getTickRecordId = ({ agent, at, sessionId }) =>
  checkIsSessionId(sessionId) ? sessionId : `${agent}-${Date.parse(at)}`;

const NO_RESULT_USAGE = { modelUsage: null, permissionDenialList: [] };

const saveTick = ({ statsDir, projectDir }, { entry, resultUsage }) => {
  writeRecord(statsDir, {
    kind: RECORD_KIND.TICK,
    id: getTickRecordId(entry),
    at: entry.at,
    role: entry.role,
    agent: entry.agent,
    item: entry.item,
    phase: entry.phase,
    model: entry.model,
    costUsd: entry.costUsd,
    ...(entry.costUnknown === true ? { costUnknown: true } : {}),
    durationMs: entry.durationMs,
    ...readTickUsage({
      projectDir,
      sessionId: entry.sessionId,
      resultUsage: resultUsage ?? NO_RESULT_USAGE,
    }),
  });
};

export const checkRanModel = (entry) =>
  typeof entry.model === 'string' &&
  (checkIsSessionId(entry.sessionId) || entry.costUnknown === true);

export const recordTick = (
  { statsDir, projectsDir, worktreePath, now },
  { entry, resultUsage },
) => {
  if (!checkRanModel(entry)) {
    return;
  }

  saveTick(
    { statsDir, projectDir: getProjectDir(projectsDir, worktreePath) },
    { entry, resultUsage },
  );
  pruneRecords(statsDir, now);
};

const collectTicks = ({ statsDir, projectsDir, logDir, getWorktreePath, now }) => {
  const oldestDate = getOldestDate(now);
  const knownNameSet = new Set(listRecordNameList(statsDir));
  const entryList = readLogEntryList(logDir)
    .filter((entry) => checkRanModel(entry) && entry.at >= oldestDate)
    .filter(
      (entry) => !knownNameSet.has(getRecordName({ at: entry.at, id: getTickRecordId(entry) })),
    );

  for (const entry of entryList) {
    const projectDir = getProjectDir(projectsDir, getWorktreePath(entry.agent));

    saveTick({ statsDir, projectDir }, { entry });
  }

  return entryList.length;
};

const getSessionKind = (suffix) => {
  if (suffix.startsWith(AGENT_DIR_PREFIX)) {
    return suffix.includes(REPLAY_INFIX) ? RECORD_KIND.REPLAY : null;
  }

  return suffix === '' || suffix.startsWith(WORKTREE_INFIX) ? RECORD_KIND.INTERACTIVE : null;
};

const listSessionList = ({ projectsDir, mainRoot }) => {
  const mainDir = getProjectDir(projectsDir, mainRoot);

  return listDirectory(projectsDir)
    .map((name) => join(projectsDir, name))
    .filter((projectDir) => projectDir.startsWith(mainDir))
    .map((projectDir) => ({
      projectDir,
      kind: getSessionKind(projectDir.slice(mainDir.length)),
    }))
    .filter(({ kind }) => kind !== null)
    .flatMap(({ projectDir, kind }) =>
      listSessionIdList(projectDir).map((id) => ({
        id,
        kind,
        projectDir,
        changedAt: statSync(getTranscriptPath(projectDir, id)).mtime,
      })),
    );
};

const getRecordId = (fileName) =>
  fileName.slice(ISO_DATE_LENGTH + NAME_SEPARATOR.length, -RECORD_EXTENSION.length);

// A session that went on has a transcript newer than its record.
const createFreshnessCheck = (statsDir) => {
  const savedAtMap = new Map(
    listRecordNameList(statsDir).map((fileName) => [
      getRecordId(fileName),
      statSync(join(statsDir, fileName)).mtime,
    ]),
  );

  return ({ id, changedAt }) => savedAtMap.has(id) && savedAtMap.get(id) >= changedAt;
};

const readSessionRecord = ({ id, kind, projectDir, changedAt }) => {
  const { startedAt, isRecognised, ...usage } = readSessionUsage({ projectDir, sessionId: id });
  const isKnown = isRecognised && usage.modelList.length > EMPTY_LIST_LENGTH;

  return {
    kind,
    id,
    at: startedAt ?? changedAt.toISOString(),
    usage: isKnown ? USAGE_SOURCE.FULL : USAGE_SOURCE.UNKNOWN,
    ...usage,
  };
};

const collectSessions = ({ statsDir, projectsDir, mainRoot, now }) => {
  const oldestDate = getOldestDate(now);
  const checkIsFresh = createFreshnessCheck(statsDir);
  const recordList = listSessionList({ projectsDir, mainRoot })
    .filter((session) => getUtcDate(session.changedAt) >= oldestDate && !checkIsFresh(session))
    .map(readSessionRecord)
    // A session belongs to the day of its start, also when it goes on for months.
    .filter((record) => record.at >= oldestDate);

  for (const record of recordList) {
    writeRecord(statsDir, record);
  }

  return recordList.length;
};

export const collectUsage = (options) => ({
  tickCount: collectTicks(options),
  sessionCount: collectSessions(options),
  deletedCount: pruneRecords(options.statsDir, options.now),
});

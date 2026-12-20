import { appendFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOG_FILE_EXTENSION = '.jsonl';
const ISO_DATE_LENGTH = 10;
const MISSING_ERROR_CODE = 'ENOENT';

export const getLogFilePath = (logDir, agent) => join(logDir, `${agent}${LOG_FILE_EXTENSION}`);

export const appendLogEntry = (logDir, agent, entry) => {
  mkdirSync(logDir, { recursive: true });
  appendFileSync(getLogFilePath(logDir, agent), `${JSON.stringify(entry)}\n`);
};

const parseLine = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
};

export const readLogEntryList = (logDir) => {
  let fileNameList;

  try {
    fileNameList = readdirSync(logDir);
  } catch (error) {
    if (error.code === MISSING_ERROR_CODE) {
      return [];
    }

    throw error;
  }

  return fileNameList
    .filter((fileName) => fileName.endsWith(LOG_FILE_EXTENSION))
    .toSorted()
    .flatMap((fileName) => readFileSync(join(logDir, fileName), 'utf8').split('\n'))
    .filter((line) => line.trim() !== '')
    .map(parseLine)
    .filter((entry) => entry !== null && typeof entry === 'object');
};

const readCost = (entry) =>
  typeof entry.costUsd === 'number' && Number.isFinite(entry.costUsd) ? entry.costUsd : 0;

export const getUtcDate = (date) => date.toISOString().slice(0, ISO_DATE_LENGTH);

export const sumDailyCost = (entryList, now) => {
  const today = getUtcDate(now);

  return entryList
    .filter((entry) => typeof entry.at === 'string' && entry.at.startsWith(today))
    .reduce((total, entry) => total + readCost(entry), 0);
};

export const sumItemCost = (entryList, number) =>
  entryList
    .filter((entry) => entry.item === number)
    .reduce((total, entry) => total + readCost(entry), 0);

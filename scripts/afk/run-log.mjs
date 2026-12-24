import { appendFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { FIRST_INDEX, ISO_DATE_LENGTH } from './constants.mjs';

const LOG_FILE_EXTENSION = '.jsonl';
export const NO_COST_USD = 0;
const NO_TIME = 0;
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

const listFileNameList = (logDir) => {
  try {
    return readdirSync(logDir);
  } catch (error) {
    if (error.code === MISSING_ERROR_CODE) {
      return [];
    }

    throw error;
  }
};

export const readLogEntryList = (logDir) =>
  listFileNameList(logDir)
    .filter((fileName) => fileName.endsWith(LOG_FILE_EXTENSION))
    .toSorted()
    .flatMap((fileName) => readFileSync(join(logDir, fileName), 'utf8').split('\n'))
    .filter((line) => line.trim() !== '')
    .map(parseLine)
    .filter((entry) => entry !== null && typeof entry === 'object');

const readCost = (entry) =>
  typeof entry.costUsd === 'number' && Number.isFinite(entry.costUsd) ? entry.costUsd : NO_COST_USD;

export const getUtcDate = (date) => date.toISOString().slice(FIRST_INDEX, ISO_DATE_LENGTH);

export const sumDailyCost = (entryList, now) => {
  const today = getUtcDate(now);

  return entryList
    .filter((entry) => typeof entry.at === 'string' && entry.at.startsWith(today))
    .reduce((total, entry) => total + readCost(entry), NO_COST_USD);
};

const readTime = (entry) => Date.parse(entry.at ?? '') || NO_TIME;

// The list joins the log files of several instances, so its order is not the order of the ticks.
const getLastCapStopTime = (entryList) =>
  Math.max(
    NO_TIME,
    ...entryList.filter((entry) => entry.storyCapReached === true).map((entry) => readTime(entry)),
  );

export const sumItemCost = (entryList, number, { startsAtCapStop = false } = {}) => {
  const itemEntryList = entryList.filter((entry) => entry.item === number);
  const startTime = startsAtCapStop ? getLastCapStopTime(itemEntryList) : NO_TIME;

  return itemEntryList
    .filter((entry) => startTime === NO_TIME || readTime(entry) > startTime)
    .reduce((total, entry) => total + readCost(entry), NO_COST_USD);
};

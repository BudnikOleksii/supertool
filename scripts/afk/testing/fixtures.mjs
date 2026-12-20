import { loadConfig } from '../config.mjs';
import { formatMarker } from '../markers.mjs';
import { createFakeGh } from './fake-gh.mjs';

export const OWNER_LOGIN = 'owner-human';
export const OUTSIDER_LOGIN = 'mallory';
export const START_TIME = '2026-12-20T10:00:00.000Z';

const MS_PER_MINUTE = 60_000;

export const createTestConfig = (overrideMap = {}) => ({
  ...loadConfig(),
  humans: [OWNER_LOGIN],
  ...overrideMap,
});

export const createClock = (startTime = START_TIME) => {
  let currentMs = Date.parse(startTime);

  return {
    now: () => new Date(currentMs),
    advanceMinutes: (minutes) => {
      currentMs += minutes * MS_PER_MINUTE;
    },
    isoAfterMinutes: (minutes) => new Date(currentMs + minutes * MS_PER_MINUTE).toISOString(),
  };
};

export const createTestContext = ({ config = createTestConfig(), clock = createClock() } = {}) => {
  const gh = createFakeGh({ now: clock.now, login: OWNER_LOGIN });

  return {
    gh,
    config,
    clock,
    now: clock.now,
    sleep: async () => {},
    redaction: { envNameList: [], env: {} },
  };
};

export const withMarker = (marker, text = 'body') => `${formatMarker(marker)}\n${text}`;

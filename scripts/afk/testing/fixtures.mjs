import { loadConfig } from '../config.mjs';
import { formatMarker, ORCHESTRATOR } from '../markers.mjs';
import { buildDeviationMarker, parseStoryItemList } from '../requirements.mjs';
import { createFakeGh } from './fake-gh.mjs';

export const OWNER_LOGIN = 'owner-human';
export const OUTSIDER_LOGIN = 'mallory';
export const STORY_BODY = [
  '## What',
  '',
  'The export guards formulas.',
  '',
  '## Behaviour',
  '',
  '1. A field that starts with `=` gets the guard.',
  '2. The amount is never guarded.',
  '',
  '## Acceptance criteria',
  '',
  '- [ ] Each behaviour has a test.',
  '- [ ] `pnpm lint` is green.',
  '',
].join('\n');
// A PR could weaken a gate through each of these with every check still green (T-58).
export const GATE_SCRIPT_LIST = [
  '.husky/pre-push',
  'scripts/ops/ci-ok.mjs',
  'scripts/ops/changed-areas.mjs',
  'scripts/ops/guard-bash.mjs',
  'scripts/check-architecture.mjs',
  'scripts/check-fixtures.mjs',
];
export const START_TIME = '2026-12-20T10:00:00.000Z';

const MS_PER_MINUTE = 60_000;

export const createTestConfig = (overrideMap = {}) => ({
  ...loadConfig(),
  humans: [OWNER_LOGIN],
  autoMerge: false,
  ...overrideMap,
});

// The values of another repository: every script has to read them from the config.
export const OTHER_PROJECT = {
  branchPrefix: 'DOCKET-',
  storyTestPattern: 'apps/web/stories/**/*.story.tsx',
};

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
    git: createFakeGit(),
    config,
    clock,
    now: clock.now,
    sleep: async () => {},
    redaction: { envNameList: [], env: {} },
  };
};

export const createFakeGit = (fileMap = {}) => ({
  readFile: ({ path }) => fileMap[path] ?? null,
});

export const createDeviationMarker = (item, storyBody = STORY_BODY) =>
  buildDeviationMarker({
    marker: { role: 'team-lead', agent: 'team-lead-1', kind: 'deviation', item },
    itemList: parseStoryItemList(storyBody),
  });

export const withMarker = (marker, text = 'body') => `${formatMarker(marker)}\n${text}`;

// Comments from the owner's login that the owner did not type.
export const MARKED_COMMENT_CASE_LIST = [
  ['the orchestrator', withMarker(ORCHESTRATOR, 'Accepted as it is.')],
  [
    'a marker of an unknown kind',
    '<!-- afk:role=orchestrator agent=orchestrator-1 kind=note -->\nAccepted as it is.',
  ],
  ['a marker with a typo', '<!-- afk:orchestrator -->\nAccepted as it is.'],
];

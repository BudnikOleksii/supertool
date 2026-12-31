import { join } from 'node:path';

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
export const RISKY_PATH_CASE_LIST = [
  ['apps/api/src/database/migrations/0007_add.sql', false],
  ['apps/api/src/database/migrations/meta/_journal.json', false],
  ['apps/api/src/auth/auth.module.ts', true],
  ['apps/api/src/auth/guards/session.guard.ts', true],
  ['packages/adapters/auth/src/index.ts', true],
  ['packages/shared/core/src/api-contract/types.gen.ts', false],
  ['packages/adapters/backend-api/src/generated/sdk.gen.ts', false],
  ['apps/api/openapi.json', false],
  ['.mcp.json', true],
  ['apps/api/src/authors/authors.service.ts', false],
  ['apps/money-tracker/src/app/page.tsx', false],
  ['docs/auth/notes.md', false],
];
export const START_TIME = '2026-12-20T10:00:00.000Z';

const MS_PER_MINUTE = 60_000;

// The tests read this file, never the config of the repository, so they pass in any repository.
export const TEST_CONFIG_PATH = join(import.meta.dirname, 'afk.config.json');

export const createTestConfig = (overrideMap = {}) => ({
  ...loadConfig({ configPath: TEST_CONFIG_PATH }),
  ...overrideMap,
});

// The values of another repository: every script has to read them from the config.
export const OTHER_PROJECT = {
  branchPrefix: 'DOCKET-',
  storyTestPattern: 'apps/web/stories/**/*.story.tsx',
  envExamplePaths: [],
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

/*
 * GitHub lists an issue under a label for some seconds after the label is gone: the list of
 * `blocked` stories starts with a copy of this issue that still has the label.
 */
export const stubStaleBlockedList = (ctx, number) => {
  const { listIssues } = ctx.gh;

  ctx.gh.listIssues = async (options) => {
    const issueList = await listIssues(options);

    if (!options.labelList.includes(ctx.config.labels.blocked)) {
      return issueList;
    }

    const issue = await ctx.gh.getIssue(number);

    return [{ ...issue, labels: [{ name: ctx.config.labels.blocked }] }, ...issueList];
  };
};

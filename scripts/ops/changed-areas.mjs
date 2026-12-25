import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { argv, env, exit, stdout } from 'node:process';
import { pathToFileURL, URL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const JOB = {
  LINT: 'lint',
  ARCH_CONTOUR: 'arch-contour',
  FMT_CHECK: 'fmt-check',
  AI_SETUP: 'ai-setup',
  TYPE_CHECK: 'type-check',
  STYLELINT: 'stylelint',
  BUILD: 'build',
  TEST: 'test',
  TEST_API: 'test-api',
  STORYBOOK: 'storybook',
  I18N_PARITY: 'i18n-parity',
  CLIENT_DRIFT: 'client-drift',
  E2E: 'e2e',
};

export const JOB_LIST = Object.values(JOB);

export const EXIT_CODE = { OK: 0, FAILURE: 1 };
export const EMPTY_LENGTH = 0;
export const JSON_INDENT = 2;
export const JOB_COLUMN_WIDTH = 14;
export const NOT_FOUND_INDEX = -1;
export const NEXT_INDEX_OFFSET = 1;
const FIRST_INDEX = 0;

export const REASON = {
  ALWAYS: 'always runs',
  FORCED: 'full run requested',
  DIFF_UNAVAILABLE: 'the diff could not be computed',
  NO_MATCH: 'no changed path needs it',
};

// What the job `test` runs: every package, or only the two script packages (T-136).
export const TEST_SCOPE = { ALL: 'all', TOOLING: 'tooling' };

const TEST_SCOPE_OUTPUT = 'test-scope';
export const ROOT_MANIFEST = 'package.json';
// Stands for the root manifest in a decision when only scripts that CI does not run changed.
const LOCAL_MANIFEST = 'package.json (local scripts only)';
const CI_WORKFLOW_URL = new URL('../../.github/workflows/ci.yml', import.meta.url);

// The four scripts decide which jobs run or run e2e. A test follows their imports.
const RUN_EVERYTHING_PATTERN_LIST = [
  '.github/**',
  'scripts/ops/changed-areas.mjs',
  'scripts/ops/ci-ok.mjs',
  'scripts/ops/e2e-run.mjs',
  'scripts/ops/machine-lock.mjs',
  'turbo.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  ROOT_MANIFEST,
  '.nvmrc',
  '.npmrc',
  '.gitignore',
];

// GitHub shows it to a person who opens a pull request; no job reads it.
const RUN_EVERYTHING_EXCLUDED_PATTERN_LIST = ['.github/pull_request_template.md'];

const DOCS_PATTERN_LIST = [
  '**/*.md',
  'docs/**',
  '.claude/**',
  '.agents/**',
  '.coderabbit.yaml',
  '.mcp.json',
  'skills-lock.json',
];

const SPEC_PATTERN_LIST = ['docs/specs/**', 'docs/changes/**'];

// Only the tests of the two script packages read these files; no package and no app does.
const TOOLING_PATTERN_LIST = [
  ...SPEC_PATTERN_LIST,
  'scripts/afk/**',
  'scripts/ops/**',
  'afk.config.json',
  LOCAL_MANIFEST,
];

const KNOWN_CODE_PATTERN_LIST = [
  ...TOOLING_PATTERN_LIST,
  'apps/**',
  'packages/**',
  'docker/**',
  'scripts/**',
  '.husky/**',
  '.oxlintrc.json',
  '.oxfmtrc.json',
  '.lintstagedrc.mjs',
  '.editorconfig',
  '.dockerignore',
  '.env.example',
  '.stylelintignore',
  'stylelint.config.js',
  'tsconfig.json',
  'commitlint.config.ts',
];

// The job ai-setup looks for dead paths in the instruction files, so moving any file can break it.
const ALWAYS_JOB_SET = new Set([JOB.FMT_CHECK, JOB.AI_SETUP]);

const ANY_CODE_JOB_SET = new Set([JOB.LINT, JOB.ARCH_CONTOUR, JOB.TEST]);

const PACKAGE_CODE_JOB_SET = new Set([JOB.TYPE_CHECK, JOB.BUILD]);

const JOB_PATTERN_LIST_MAP = {
  [JOB.STYLELINT]: [
    '**/*.scss',
    '**/*.css',
    'stylelint.config.js',
    '.stylelintignore',
    'packages/stylelint-config/**',
    '**/package.json',
  ],
  // The API and the workspace packages it depends on; a test reads them from the manifests (T-139).
  [JOB.TEST_API]: [
    'apps/api/**',
    'packages/shared/config/**',
    'packages/shared/core/**',
    'packages/typescript-config/**',
  ],
  [JOB.STORYBOOK]: ['**'],
  [JOB.I18N_PARITY]: [
    '**/messages/**',
    'scripts/check-i18n-parity.mjs',
    'scripts/ops/constant-list.mjs',
    'packages/shell/src/components/theme-switcher/constants.ts',
    'packages/shared/config/src/i18n/locales.ts',
  ],
  [JOB.CLIENT_DRIFT]: [
    'apps/api/**',
    'packages/shared/**',
    'packages/adapters/backend-api/**',
    'packages/typescript-config/**',
  ],
  [JOB.E2E]: ['apps/**', 'packages/**', 'docker/**', '.dockerignore'],
};

const JOB_EXCLUDED_PATTERN_LIST_MAP = {
  [JOB.STORYBOOK]: [...TOOLING_PATTERN_LIST, 'apps/api/**'],
  // Code that never reaches the running app. Named per app, so a new app starts e2e in full.
  [JOB.E2E]: [
    'packages/lint-config/**',
    'packages/port-fakes/**',
    'packages/**/*.test.ts',
    'packages/**/*.test.tsx',
    'apps/api/**/*.spec.ts',
    'apps/api/test/**',
    'apps/money-tracker/**/*.test.ts',
    'apps/money-tracker/**/*.test.tsx',
    'apps/storybook/**',
  ],
};

const REGEX_SPECIAL_CHARACTER_PATTERN = /[.+^${}()|[\]\\]/gu;
const GLOB_TOKEN_PATTERN = /\*\*\/|\*\*|\*/gu;
const GLOB_TOKEN_REGEX_MAP = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*' };

const convertGlobToRegex = (glob) => {
  const escaped = glob.replace(REGEX_SPECIAL_CHARACTER_PATTERN, String.raw`\$&`);
  const source = escaped.replace(GLOB_TOKEN_PATTERN, (token) => GLOB_TOKEN_REGEX_MAP[token]);

  return new RegExp(`^${source}$`, 'u');
};

const prepareMatcher = (patternList) => {
  const regexList = patternList.map(convertGlobToRegex);

  return (path) => regexList.some((regex) => regex.test(path));
};

const checkIsSpec = prepareMatcher(SPEC_PATTERN_LIST);
const checkMatchesDocs = prepareMatcher(DOCS_PATTERN_LIST);
const checkIsDocs = (path) => checkMatchesDocs(path) && !checkIsSpec(path);
const checkIsKnownCode = prepareMatcher(KNOWN_CODE_PATTERN_LIST);
const checkIsTooling = prepareMatcher(TOOLING_PATTERN_LIST);
const prepareExcludingMatcher = ({ patternList, excludedPatternList = [] }) => {
  const checkIsIncluded = prepareMatcher(patternList);
  const checkIsExcluded = prepareMatcher(excludedPatternList);

  return (path) => checkIsIncluded(path) && !checkIsExcluded(path);
};
const checkRunsEverything = prepareExcludingMatcher({
  patternList: RUN_EVERYTHING_PATTERN_LIST,
  excludedPatternList: RUN_EVERYTHING_EXCLUDED_PATTERN_LIST,
});
const JOB_MATCHER_MAP = Object.fromEntries(
  Object.entries(JOB_PATTERN_LIST_MAP).map(([job, patternList]) => [
    job,
    prepareExcludingMatcher({
      patternList,
      excludedPatternList: JOB_EXCLUDED_PATTERN_LIST_MAP[job],
    }),
  ]),
);

const prepareUniformDecision = (run, reason) => ({
  runEverything: run,
  testScope: TEST_SCOPE.ALL,
  jobs: Object.fromEntries(
    JOB_LIST.map((job) => {
      if (ALWAYS_JOB_SET.has(job)) {
        return [job, { run: true, reason: REASON.ALWAYS }];
      }

      return [job, { run, reason }];
    }),
  ),
});

export const prepareFullRunDecision = (reason = REASON.FORCED) =>
  prepareUniformDecision(true, reason);

const getJobReason = (job, { codePathList, packagePathList }) => {
  if (ALWAYS_JOB_SET.has(job)) {
    return REASON.ALWAYS;
  }

  if (ANY_CODE_JOB_SET.has(job)) {
    return codePathList.at(FIRST_INDEX);
  }

  if (PACKAGE_CODE_JOB_SET.has(job)) {
    return packagePathList.at(FIRST_INDEX);
  }

  return codePathList.find(JOB_MATCHER_MAP[job]);
};

// `isLocalManifestChange` comes from the content of the file: without it the file starts every job.
export const getJobDecision = (pathList, { isLocalManifestChange = false } = {}) => {
  const changedPathList = pathList
    .map((path) => path.trim())
    .filter((path) => path !== '')
    .map((path) => (isLocalManifestChange && path === ROOT_MANIFEST ? LOCAL_MANIFEST : path));
  const everythingPath = changedPathList.find(
    (path) => checkRunsEverything(path) || (!checkIsDocs(path) && !checkIsKnownCode(path)),
  );

  if (everythingPath !== undefined) {
    return prepareFullRunDecision(everythingPath);
  }

  const codePathList = changedPathList.filter((path) => !checkIsDocs(path));
  const packagePathList = codePathList.filter((path) => !checkIsTooling(path));
  const isToolingOnly =
    codePathList.length > EMPTY_LENGTH && packagePathList.length === EMPTY_LENGTH;

  return {
    runEverything: false,
    testScope: isToolingOnly ? TEST_SCOPE.TOOLING : TEST_SCOPE.ALL,
    jobs: Object.fromEntries(
      JOB_LIST.map((job) => {
        const reason = getJobReason(job, { codePathList, packagePathList });

        return [job, { run: reason !== undefined, reason: reason ?? REASON.NO_MATCH }];
      }),
    ),
  };
};

export const mergeJobDecisionList = (decisionList) => ({
  runEverything: decisionList.some((decision) => decision.runEverything),
  testScope:
    decisionList.length > EMPTY_LENGTH &&
    decisionList.every((decision) => decision.testScope === TEST_SCOPE.TOOLING)
      ? TEST_SCOPE.TOOLING
      : TEST_SCOPE.ALL,
  jobs: Object.fromEntries(
    JOB_LIST.map((job) => {
      const running = decisionList.find((decision) => decision.jobs[job].run);

      return [job, running?.jobs[job] ?? { run: false, reason: REASON.NO_MATCH }];
    }),
  ),
});

const runGit = (argumentList, cwd) =>
  execFileSync('git', argumentList, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const getChangedPathList = ({ base, head, cwd }) =>
  runGit(['diff', '--name-only', '--no-renames', base, head], cwd)
    .split('\n')
    .filter((path) => path !== '');

const PNPM_COMMAND_PATTERN = /\bpnpm (?:run )?(?<name>[a-z][\w:-]*)/gu;

// `pnpm install`, the first step of every CI job, runs these scripts of the root package.
const INSTALL_SCRIPT_LIST = [
  'pnpm:devPreinstall',
  'preinstall',
  'install',
  'postinstall',
  'preprepare',
  'prepare',
  'postprepare',
];

// The package manager runs `pre<name>` and `post<name>` around a script on its own.
export const listCiScriptNameList = (workflow) => {
  const commandList = [...workflow.matchAll(PNPM_COMMAND_PATTERN)].map(({ groups }) => groups.name);

  return [
    ...new Set([
      ...commandList.flatMap((name) => [name, `pre${name}`, `post${name}`]),
      ...INSTALL_SCRIPT_LIST,
    ]),
  ];
};

const parseManifest = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const listChangedNameList = ({ base, head, scriptNameList }) =>
  scriptNameList.filter((name) => base.scripts?.[name] !== head.scripts?.[name]);

export const listChangedScriptList = ({ baseText, headText, scriptNameList }) => {
  const base = parseManifest(baseText);
  const head = parseManifest(headText);

  return base === null || head === null
    ? null
    : listChangedNameList({ base, head, scriptNameList });
};

export const checkIsLocalManifestChange = ({ baseText, headText, workflow }) => {
  const base = parseManifest(baseText);
  const head = parseManifest(headText);

  if (base === null || head === null) {
    return false;
  }

  const { scripts: _baseScripts, ...baseRest } = base;
  const { scripts: _headScripts, ...headRest } = head;

  return (
    isDeepStrictEqual(baseRest, headRest) &&
    listChangedNameList({ base, head, scriptNameList: listCiScriptNameList(workflow) }).length ===
      EMPTY_LENGTH
  );
};

const checkHasLocalManifestChange = ({ base, head, cwd }) => {
  try {
    return checkIsLocalManifestChange({
      baseText: runGit(['show', `${base}:${ROOT_MANIFEST}`], cwd),
      headText: runGit(['show', `${head}:${ROOT_MANIFEST}`], cwd),
      workflow: readFileSync(CI_WORKFLOW_URL, 'utf8'),
    });
  } catch {
    return false;
  }
};

// The one decision for two commits: CI and the checks before a push both take it.
export const getDiffDecision = ({ base, head, cwd }) => {
  const pathList = getChangedPathList({ base, head, cwd });

  return getJobDecision(pathList, {
    isLocalManifestChange:
      pathList.includes(ROOT_MANIFEST) && checkHasLocalManifestChange({ base, head, cwd }),
  });
};

const getPullRequestMergeDecision = () => {
  runGit(['rev-parse', '--verify', '--quiet', 'HEAD^2']);

  return getDiffDecision({ base: 'HEAD^1', head: 'HEAD' });
};

const formatRow = (name, value) => `${name.padEnd(JOB_COLUMN_WIDTH)}${value}`;

export const formatDecision = ({ jobs, testScope }) =>
  [
    ...JOB_LIST.map((job) =>
      formatRow(job, `${jobs[job].run ? 'run ' : 'skip'}  ${jobs[job].reason}`),
    ),
    formatRow(TEST_SCOPE_OUTPUT, testScope),
  ].join('\n');

export const formatGithubOutput = ({ jobs, testScope }) =>
  [
    ...JOB_LIST.map((job) => `${job}=${String(jobs[job].run)}`),
    `${TEST_SCOPE_OUTPUT}=${testScope}`,
    '',
  ].join('\n');

const FLAG = {
  ALL: '--all',
  PULL_REQUEST_MERGE: '--pull-request-merge',
  BASE: '--base',
  HEAD: '--head',
  PATHS: '--paths',
  JSON: '--json',
  GITHUB_OUTPUT: '--github-output',
};

const getFlagValue = (argumentList, flag) => {
  const index = argumentList.indexOf(flag);

  if (index === NOT_FOUND_INDEX) {
    return undefined;
  }

  return argumentList.at(index + NEXT_INDEX_OFFSET);
};

const getPathListAfterFlag = (argumentList, flag) => {
  const rest = argumentList.slice(argumentList.indexOf(flag) + NEXT_INDEX_OFFSET);

  return rest.filter((argument) => !argument.startsWith('--'));
};

const decideFromGit = (argumentList) => {
  if (argumentList.includes(FLAG.PULL_REQUEST_MERGE)) {
    return getPullRequestMergeDecision();
  }

  const base = getFlagValue(argumentList, FLAG.BASE);
  const head = getFlagValue(argumentList, FLAG.HEAD) ?? 'HEAD';

  if (base === undefined) {
    return prepareFullRunDecision(REASON.DIFF_UNAVAILABLE);
  }

  return getDiffDecision({ base, head });
};

const decideFromArgumentList = (argumentList) => {
  if (argumentList.includes(FLAG.ALL)) {
    return prepareFullRunDecision();
  }

  if (argumentList.includes(FLAG.PATHS)) {
    return getJobDecision(getPathListAfterFlag(argumentList, FLAG.PATHS));
  }

  try {
    return decideFromGit(argumentList);
  } catch {
    return prepareFullRunDecision(REASON.DIFF_UNAVAILABLE);
  }
};

export const main = (argumentList) => {
  const decision = decideFromArgumentList(argumentList);

  if (argumentList.includes(FLAG.JSON)) {
    stdout.write(`${JSON.stringify(decision, null, JSON_INDENT)}\n`);
  } else {
    stdout.write(`${formatDecision(decision)}\n`);
  }

  if (argumentList.includes(FLAG.GITHUB_OUTPUT) && env.GITHUB_OUTPUT !== undefined) {
    appendFileSync(env.GITHUB_OUTPUT, formatGithubOutput(decision));
  }

  return EXIT_CODE.OK;
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(main(scriptArgumentList));
}

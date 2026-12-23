import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { argv, env, exit, stdout } from 'node:process';
import { pathToFileURL } from 'node:url';

export const JOB = {
  LINT: 'lint',
  ARCH_CONTOUR: 'arch-contour',
  FMT_CHECK: 'fmt-check',
  AI_SETUP: 'ai-setup',
  TYPE_CHECK: 'type-check',
  STYLELINT: 'stylelint',
  BUILD: 'build',
  TEST: 'test',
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

export const REASON = {
  ALWAYS: 'always runs',
  FORCED: 'full run requested',
  DIFF_UNAVAILABLE: 'the diff could not be computed',
  NO_MATCH: 'no changed path needs it',
};

const RUN_EVERYTHING_PATTERN_LIST = [
  '.github/**',
  'scripts/ops/**',
  'turbo.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'package.json',
  '.nvmrc',
  '.npmrc',
  '.gitignore',
  'afk.config.json',
];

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

const KNOWN_CODE_PATTERN_LIST = [
  ...SPEC_PATTERN_LIST,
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

const ANY_CODE_JOB_SET = new Set([
  JOB.LINT,
  JOB.ARCH_CONTOUR,
  JOB.TYPE_CHECK,
  JOB.BUILD,
  JOB.TEST,
  JOB.STORYBOOK,
]);

const JOB_PATTERN_LIST_MAP = {
  [JOB.STYLELINT]: [
    '**/*.scss',
    '**/*.css',
    'stylelint.config.js',
    '.stylelintignore',
    'packages/stylelint-config/**',
    '**/package.json',
  ],
  [JOB.I18N_PARITY]: [
    '**/messages/**',
    'scripts/check-i18n-parity.mjs',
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
  [JOB.E2E]: ['packages/lint-config/**'],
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

const checkRunsEverything = prepareMatcher(RUN_EVERYTHING_PATTERN_LIST);
const checkIsSpec = prepareMatcher(SPEC_PATTERN_LIST);
const checkMatchesDocs = prepareMatcher(DOCS_PATTERN_LIST);
const checkIsDocs = (path) => checkMatchesDocs(path) && !checkIsSpec(path);
const checkIsKnownCode = prepareMatcher(KNOWN_CODE_PATTERN_LIST);
const prepareJobMatcher = ({ patternList, excludedPatternList = [] }) => {
  const checkIsIncluded = prepareMatcher(patternList);
  const checkIsExcluded = prepareMatcher(excludedPatternList);

  return (path) => checkIsIncluded(path) && !checkIsExcluded(path);
};
const JOB_MATCHER_MAP = Object.fromEntries(
  Object.entries(JOB_PATTERN_LIST_MAP).map(([job, patternList]) => [
    job,
    prepareJobMatcher({ patternList, excludedPatternList: JOB_EXCLUDED_PATTERN_LIST_MAP[job] }),
  ]),
);

const prepareUniformDecision = (run, reason) => ({
  runEverything: run,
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

const getJobReason = (job, codePathList) => {
  if (ALWAYS_JOB_SET.has(job)) {
    return REASON.ALWAYS;
  }

  if (ANY_CODE_JOB_SET.has(job)) {
    const [firstCodePath] = codePathList;

    return firstCodePath;
  }

  return codePathList.find((path) => JOB_MATCHER_MAP[job](path));
};

export const getJobDecision = (pathList) => {
  const changedPathList = pathList.map((path) => path.trim()).filter((path) => path !== '');
  const everythingPath = changedPathList.find(
    (path) => checkRunsEverything(path) || (!checkIsDocs(path) && !checkIsKnownCode(path)),
  );

  if (everythingPath !== undefined) {
    return prepareFullRunDecision(everythingPath);
  }

  const codePathList = changedPathList.filter((path) => !checkIsDocs(path));

  return {
    runEverything: false,
    jobs: Object.fromEntries(
      JOB_LIST.map((job) => {
        const reason = getJobReason(job, codePathList);

        return [job, { run: reason !== undefined, reason: reason ?? REASON.NO_MATCH }];
      }),
    ),
  };
};

export const mergeJobDecisionList = (decisionList) => ({
  runEverything: decisionList.some((decision) => decision.runEverything),
  jobs: Object.fromEntries(
    JOB_LIST.map((job) => {
      const running = decisionList.find((decision) => decision.jobs[job].run);

      return [job, running?.jobs[job] ?? { run: false, reason: REASON.NO_MATCH }];
    }),
  ),
});

const runGit = (argumentList, cwd) =>
  execFileSync('git', argumentList, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export const getChangedPathList = ({ base, head, cwd }) =>
  runGit(['diff', '--name-only', '--no-renames', base, head], cwd)
    .split('\n')
    .filter((path) => path !== '');

const getPullRequestMergePathList = (cwd) => {
  runGit(['rev-parse', '--verify', '--quiet', 'HEAD^2'], cwd);

  return getChangedPathList({ base: 'HEAD^1', head: 'HEAD', cwd });
};

export const formatDecision = (decision) =>
  JOB_LIST.map((job) => {
    const { run, reason } = decision.jobs[job];
    const verdict = run ? 'run ' : 'skip';

    return `${job.padEnd(JOB_COLUMN_WIDTH)}${verdict}  ${reason}`;
  }).join('\n');

export const formatGithubOutput = (decision) =>
  JOB_LIST.map((job) => `${job}=${String(decision.jobs[job].run)}\n`).join('');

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
    return getJobDecision(getPullRequestMergePathList());
  }

  const base = getFlagValue(argumentList, FLAG.BASE);
  const head = getFlagValue(argumentList, FLAG.HEAD) ?? 'HEAD';

  if (base === undefined) {
    return prepareFullRunDecision(REASON.DIFF_UNAVAILABLE);
  }

  return getJobDecision(getChangedPathList({ base, head }));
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

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stdout } from 'node:process';

import { CHECK_LIST, getLintRuleIdList, getRepoCheckList } from '../rules/registry.mjs';
import { compareLimitsWithBase, formatRaisedLimit, LIMITS_GIT_PATH } from './base-limits.mjs';
import { getConfigProblemList } from './config-severity.mjs';
import {
  countViolations,
  formatLimitProblem,
  formatSummary,
  getLimitProblemList,
  getPackageOfFile,
  LIMIT_PROBLEM,
  lowerLimits,
} from './limits.mjs';
import { runArchitectureLint } from './oxlint-runner.mjs';
import { ARCHITECTURE_CONFIG_PATH, LIMITS_PATH, REPO_ROOT } from './paths.mjs';

export const FLAG = {
  SUMMARY: '--summary',
  LOWER_LIMITS: '--lower-limits',
  LIST: '--list',
  COMPARE_LIMITS: '--compare-limits',
};

export const IGNORE_PATTERN_LIST = [
  '**/node_modules/**',
  '**/dist/**',
  '**/.next/**',
  '**/storybook-static/**',
  '**/coverage/**',
  '**/playwright-report/**',
  '**/test-results/**',
  'packages/shared/core/src/api-contract/**',
  'packages/adapters/backend-api/src/generated/**',
  'packages/lint-config/fixtures/**',
  '.claude/**',
  '.agents/**',
  'example/**',
];

const PACKAGE_MANIFEST = 'package.json';
const JSON_INDENT = 2;
const UNLOWERABLE_PROBLEM_LIST = [LIMIT_PROBLEM.INVALID];

const prepareCountKey = (packageName, ruleId) => `${packageName}\n${ruleId}`;

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const write = (text) => stdout.write(`${text}\n`);

const writeLineList = (lineList) => {
  if (lineList.length > 0) {
    write(lineList.join('\n'));
  }
};

export const getArchitectureVerdict = ({
  config,
  limits,
  lintResult,
  checkIsPackage,
  ruleIdList,
  repoCheckIdList = [],
}) => {
  const { violationList, unexpectedList, fileCount } = lintResult;
  const countedRuleIdList = [...ruleIdList, ...repoCheckIdList];
  const counts = countViolations({ violationList, checkIsPackage });
  const configProblemList = getConfigProblemList({ config, lintRuleIdList: ruleIdList }).map(
    (problem) => `config: ${problem}`,
  );
  const runProblemList = [
    ...(fileCount > 0 ? [] : ['run: oxlint linted no files, so nothing was checked']),
    ...unexpectedList.map(
      ({ file, message }) => `run: unexpected diagnostic in ${file}: ${message}`,
    ),
  ];
  const limitProblemList = getLimitProblemList({
    limits,
    counts,
    checkIsPackage,
    ruleIdList: countedRuleIdList,
  });
  const grownKeyList = limitProblemList
    .filter(({ type }) => type === LIMIT_PROBLEM.GROWN)
    .map((problem) => prepareCountKey(problem.package, problem.rule));
  const grownViolationList = violationList.filter(({ file, ruleId }) =>
    grownKeyList.includes(prepareCountKey(getPackageOfFile({ file, checkIsPackage }), ruleId)),
  );

  return {
    counts,
    fileCount,
    limitProblemList,
    grownViolationList,
    problemList: [
      ...configProblemList,
      ...runProblemList,
      ...limitProblemList.map(formatLimitProblem),
    ],
  };
};

const formatViolation = ({ file, ruleId, message }) => `  ${file}  ${ruleId}  ${message}`;

const runLowerLimits = ({ limits, verdict }) => {
  if (verdict.limitProblemList.some(({ type }) => UNLOWERABLE_PROBLEM_LIST.includes(type))) {
    write('lint:arch: the limits file is malformed; fix it by hand first');

    return 1;
  }

  const lowered = lowerLimits({ limits, counts: verdict.counts });

  writeFileSync(LIMITS_PATH, `${JSON.stringify(lowered, null, JSON_INDENT)}\n`);
  write(formatSummary({ limits: lowered, counts: verdict.counts }));

  const grownProblemList = verdict.limitProblemList.filter(
    ({ type }) => type === LIMIT_PROBLEM.GROWN,
  );

  if (grownProblemList.length > 0) {
    write(grownProblemList.map(formatLimitProblem).join('\n'));
    write('lint:arch: limits were lowered where possible; the counts above their limit remain');

    return 1;
  }

  write('lint:arch: limits lowered to the current counts');

  return 0;
};

export const runRepoCheckList = ({ repoCheckList, repoRoot }) =>
  repoCheckList.flatMap(({ id, checkRepo }) =>
    checkRepo({ repoRoot }).map(({ file, message }) => ({ ruleId: id, file, message })),
  );

const runArchitectureChecks = async (repoCheckList) => {
  const lintResult = await runArchitectureLint({
    cwd: REPO_ROOT,
    configPath: ARCHITECTURE_CONFIG_PATH,
    pathList: ['.'],
    ignorePatternList: IGNORE_PATTERN_LIST,
  });

  return {
    ...lintResult,
    violationList: [
      ...lintResult.violationList,
      ...runRepoCheckList({ repoCheckList, repoRoot: REPO_ROOT }),
    ],
  };
};

const runCompareLimits = ({ argumentList, repoRoot }) => {
  const base = argumentList[argumentList.indexOf(FLAG.COMPARE_LIMITS) + 1];

  if (base === undefined || base.startsWith('-')) {
    write(`lint:arch: ${FLAG.COMPARE_LIMITS} needs the base commit, for example HEAD^1`);

    return 1;
  }

  const raisedLimitList = compareLimitsWithBase({
    base,
    limits: readJson(join(repoRoot, LIMITS_GIT_PATH)),
    cwd: repoRoot,
  });

  if (raisedLimitList.length > 0) {
    writeLineList(raisedLimitList.map((raisedLimit) => `  - ${formatRaisedLimit(raisedLimit)}`));
    write(`lint:arch: ${raisedLimitList.length} limits are higher than in ${base}`);

    return 1;
  }

  write(`lint:arch: no limit is higher than in ${base}`);

  return 0;
};

export const main = async (argumentList, { repoRoot = REPO_ROOT } = {}) => {
  if (argumentList.includes(FLAG.COMPARE_LIMITS)) {
    return runCompareLimits({ argumentList, repoRoot });
  }

  const config = readJson(ARCHITECTURE_CONFIG_PATH);
  const limits = readJson(LIMITS_PATH);
  const ruleIdList = getLintRuleIdList(CHECK_LIST);
  const repoCheckList = getRepoCheckList(CHECK_LIST);
  const repoCheckIdList = repoCheckList.map(({ id }) => id);
  const lintResult = await runArchitectureChecks(repoCheckList);
  const checkIsPackage = (directory) => existsSync(join(REPO_ROOT, directory, PACKAGE_MANIFEST));
  const verdict = getArchitectureVerdict({
    config,
    limits,
    lintResult,
    checkIsPackage,
    ruleIdList,
    repoCheckIdList,
  });

  if (argumentList.includes(FLAG.SUMMARY)) {
    if (argumentList.includes(FLAG.LIST)) {
      writeLineList(lintResult.violationList.map(formatViolation));
    }

    write(formatSummary({ limits, counts: verdict.counts }));

    return 0;
  }

  if (argumentList.includes(FLAG.LOWER_LIMITS)) {
    return runLowerLimits({ limits, verdict });
  }

  if (verdict.problemList.length > 0) {
    writeLineList(verdict.grownViolationList.map(formatViolation));
    writeLineList(verdict.problemList.map((problem) => `  - ${problem}`));
    write(`lint:arch: ${verdict.problemList.length} problems`);

    return 1;
  }

  write(formatSummary({ limits, counts: verdict.counts }));
  write(
    `lint:arch: ${ruleIdList.length} rules over ${verdict.fileCount} files and ${repoCheckIdList.length} package checks, every count equals its limit`,
  );

  return 0;
};

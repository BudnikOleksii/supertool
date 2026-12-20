import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

export const LIMITS_ID = 'contour/suppressions-descend';
export const ROOT_PACKAGE = '.';

export const LIMIT_PROBLEM = {
  GROWN: 'grown',
  STALE: 'stale',
  UNKNOWN_PACKAGE: 'unknown-package',
  UNKNOWN_RULE: 'unknown-rule',
  INVALID: 'invalid',
};

const MINIMUM_LIMIT = 1;

const checkIsRecord = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const checkIsValidLimit = (limit) => Number.isInteger(limit) && limit >= MINIMUM_LIMIT;

export const getPackageOfFile = ({ file, checkIsPackage }) => {
  let directory = posix.dirname(file);

  while (directory !== ROOT_PACKAGE && directory !== '/') {
    if (checkIsPackage(directory)) {
      return directory;
    }

    directory = posix.dirname(directory);
  }

  return ROOT_PACKAGE;
};

export const countViolations = ({ violationList, checkIsPackage }) => {
  const counts = {};

  violationList.forEach(({ file, ruleId }) => {
    const packageName = getPackageOfFile({ file, checkIsPackage });

    counts[packageName] ??= {};
    counts[packageName][ruleId] = (counts[packageName][ruleId] ?? 0) + 1;
  });

  return counts;
};

const getEntryProblemList = ({ packageName, ruleId, limit, count, ruleIdList }) => {
  const entry = { package: packageName, rule: ruleId, limit, count };

  if (!ruleIdList.includes(ruleId)) {
    return [{ ...entry, type: LIMIT_PROBLEM.UNKNOWN_RULE }];
  }

  if (!checkIsValidLimit(limit)) {
    return [{ ...entry, type: LIMIT_PROBLEM.INVALID }];
  }

  if (count > limit) {
    return [{ ...entry, type: LIMIT_PROBLEM.GROWN }];
  }

  if (count < limit) {
    return [{ ...entry, type: LIMIT_PROBLEM.STALE }];
  }

  return [];
};

const getPackageProblemList = ({ packageName, ruleLimits, counts, checkIsPackage, ruleIdList }) => {
  if (packageName !== ROOT_PACKAGE && !checkIsPackage(packageName)) {
    return [{ type: LIMIT_PROBLEM.UNKNOWN_PACKAGE, package: packageName }];
  }

  if (!checkIsRecord(ruleLimits)) {
    return [{ type: LIMIT_PROBLEM.INVALID, package: packageName }];
  }

  return Object.entries(ruleLimits).flatMap(([ruleId, limit]) =>
    getEntryProblemList({
      packageName,
      ruleId,
      limit,
      count: counts[packageName]?.[ruleId] ?? 0,
      ruleIdList,
    }),
  );
};

const getUnlistedProblemList = ({ limits, counts }) =>
  Object.entries(counts).flatMap(([packageName, ruleCounts]) =>
    Object.entries(ruleCounts)
      .filter(([ruleId]) => limits[packageName]?.[ruleId] === undefined)
      .map(([ruleId, count]) => ({
        type: LIMIT_PROBLEM.GROWN,
        package: packageName,
        rule: ruleId,
        limit: 0,
        count,
      })),
  );

export const getLimitProblemList = ({ limits, counts, checkIsPackage, ruleIdList }) => {
  if (!checkIsRecord(limits)) {
    return [{ type: LIMIT_PROBLEM.INVALID }];
  }

  const listedProblemList = Object.entries(limits).flatMap(([packageName, ruleLimits]) =>
    getPackageProblemList({ packageName, ruleLimits, counts, checkIsPackage, ruleIdList }),
  );
  const recordLimits = Object.fromEntries(
    Object.entries(limits).filter(([, ruleLimits]) => checkIsRecord(ruleLimits)),
  );

  return [...listedProblemList, ...getUnlistedProblemList({ limits: recordLimits, counts })];
};

export const lowerLimits = ({ limits, counts }) =>
  Object.fromEntries(
    Object.entries(limits)
      .map(([packageName, ruleLimits]) => [
        packageName,
        Object.fromEntries(
          Object.entries(ruleLimits)
            .map(([ruleId, limit]) => {
              const count = counts[packageName]?.[ruleId] ?? 0;

              return [ruleId, checkIsValidLimit(limit) ? Math.min(limit, count) : limit];
            })
            .filter(([, limit]) => limit !== 0),
        ),
      ])
      .filter(([, ruleLimits]) => Object.keys(ruleLimits).length > 0),
  );

const PROBLEM_FORMATTER_MAP = {
  [LIMIT_PROBLEM.GROWN]: ({ package: packageName, rule, limit, count }) =>
    `${packageName}: ${rule} has ${count} violations, the limit is ${limit}. Fix the new ones; a limit is never raised to make room.`,
  [LIMIT_PROBLEM.STALE]: ({ package: packageName, rule, limit, count }) =>
    `${packageName}: ${rule} has ${count} violations, the limit is still ${limit}. Lower it with "pnpm lint:arch:lower-limits".`,
  [LIMIT_PROBLEM.UNKNOWN_PACKAGE]: ({ package: packageName }) =>
    `${packageName}: the limits file names a directory that is not a package.`,
  [LIMIT_PROBLEM.UNKNOWN_RULE]: ({ package: packageName, rule }) =>
    `${packageName}: the limits file names "${rule}", which is not a registered architecture rule.`,
  [LIMIT_PROBLEM.INVALID]: ({ package: packageName, rule }) =>
    `${[packageName, rule].filter((part) => part !== undefined).join(': ') || 'limits file'}: expected { "<package>": { "<rule>": <integer of 1 or more> } }.`,
};

export const formatLimitProblem = (problem) => PROBLEM_FORMATTER_MAP[problem.type](problem);

export const formatSummary = ({ limits, counts }) => {
  const packageNameList = [...new Set([...Object.keys(counts), ...Object.keys(limits)])].toSorted();
  const rowList = packageNameList.flatMap((packageName) => {
    const ruleIdList = [
      ...new Set([
        ...Object.keys(counts[packageName] ?? {}),
        ...Object.keys(limits[packageName] ?? {}),
      ]),
    ].toSorted();

    return ruleIdList.map((ruleId) => ({
      packageName,
      ruleId,
      count: counts[packageName]?.[ruleId] ?? 0,
      limit: limits[packageName]?.[ruleId] ?? 0,
    }));
  });

  if (rowList.length === 0) {
    return 'architecture limits: no violations are counted and the limits file is empty';
  }

  const total = rowList.reduce((sum, { count }) => sum + count, 0);
  const lineList = rowList.map(
    ({ packageName, ruleId, count, limit }) =>
      `${String(count).padStart(5)} / ${String(limit).padEnd(5)} ${packageName}  ${ruleId}`,
  );

  return ['count / limit  package  rule', ...lineList, `total: ${total}`].join('\n');
};

export const checkLimitsFixtureCase = ({ path }) => {
  const { limits, counts, packageList, ruleIdList } = JSON.parse(readFileSync(path, 'utf8'));

  return getLimitProblemList({
    limits,
    counts,
    ruleIdList,
    checkIsPackage: (packageName) => packageList.includes(packageName),
  }).map(formatLimitProblem);
};

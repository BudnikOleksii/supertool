import { execFileSync } from 'node:child_process';

import { REPO_ROOT } from './paths.mjs';

export const LIMITS_GIT_PATH = 'packages/lint-config/architecture-limits.json';
const FIXTURE_GIT_PATH = 'packages/lint-config/fixtures';
const NO_LIMIT = 0;

const runGit = ({ argumentList, cwd }) =>
  execFileSync('git', argumentList, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const listLimitEntryList = (limits) =>
  Object.entries(limits).flatMap(([packageName, ruleLimits]) =>
    Object.entries(ruleLimits).map(([rule, limit]) => ({ package: packageName, rule, limit })),
  );

// A rule that the base does not have yet may bring its first limits; every other limit only goes
// down. A limit that is missing in the base means zero.
export const getRaisedLimitList = ({ baseLimits, limits, checkIsRuleInBase }) =>
  listLimitEntryList(limits)
    .map((entry) => ({
      ...entry,
      baseLimit: baseLimits[entry.package]?.[entry.rule] ?? NO_LIMIT,
    }))
    .filter(
      ({ rule, limit, baseLimit }) =>
        !(limit <= baseLimit) && (baseLimit > NO_LIMIT || checkIsRuleInBase(rule)),
    );

export const formatRaisedLimit = ({ package: packageName, rule, limit, baseLimit }) =>
  `${packageName}: the limit of ${rule} went from ${baseLimit} to ${limit}. Fix the new violations; a limit is only added in the pull request that adds the rule.`;

// Every rule and script check has a fixture directory (T-08), so the directory in the base commit
// says that the rule was there.
export const readBaseRuleList = ({ base, cwd = REPO_ROOT }) => {
  const pathList = runGit({
    argumentList: ['ls-tree', '-r', '--name-only', base, '--', `${FIXTURE_GIT_PATH}/`],
    cwd,
  })
    .split('\n')
    .filter((path) => path !== '');

  if (pathList.length === 0) {
    throw new Error(`${base} has no rule fixtures under ${FIXTURE_GIT_PATH}`);
  }

  return [
    ...new Set(
      pathList.map((path) => {
        const [namespace, ruleName] = path.slice(`${FIXTURE_GIT_PATH}/`.length).split('/');

        return `${namespace}/${ruleName}`;
      }),
    ),
  ];
};

export const readBaseLimits = ({ base, cwd = REPO_ROOT }) =>
  JSON.parse(runGit({ argumentList: ['show', `${base}:${LIMITS_GIT_PATH}`], cwd }));

export const compareLimitsWithBase = ({ base, limits, cwd = REPO_ROOT }) => {
  const baseRuleList = readBaseRuleList({ base, cwd });

  return getRaisedLimitList({
    baseLimits: readBaseLimits({ base, cwd }),
    limits,
    checkIsRuleInBase: (rule) => baseRuleList.includes(rule),
  });
};

import { readFileSync } from 'node:fs';

import { checkIsArchitectureRuleId } from '../rules/namespaces.mjs';

export const CONFIG_SEVERITY_ID = 'contour/config-severity';

const SEVERITY_ERROR = 'error';

const getSeverity = (ruleConfig) => (Array.isArray(ruleConfig) ? ruleConfig.at(0) : ruleConfig);

const getOverrideProblemList = (overrideList) =>
  overrideList.flatMap((override) =>
    Object.keys(override.rules ?? {})
      .filter(checkIsArchitectureRuleId)
      .map((ruleId) => `an override sets "${ruleId}"; overrides must not touch architecture rules`),
  );

export const getConfigProblemList = ({ config, lintRuleIdList }) => {
  const ruleMap = config.rules ?? {};
  const configuredRuleIdList = Object.keys(ruleMap);
  const missingProblemList = lintRuleIdList
    .filter((ruleId) => !configuredRuleIdList.includes(ruleId))
    .map((ruleId) => `"${ruleId}" is registered but the config does not switch it on`);
  const severityProblemList = configuredRuleIdList
    .filter((ruleId) => getSeverity(ruleMap[ruleId]) !== SEVERITY_ERROR)
    .map(
      (ruleId) =>
        `"${ruleId}" has severity ${JSON.stringify(getSeverity(ruleMap[ruleId]))}; every rule here is "${SEVERITY_ERROR}"`,
    );
  const unknownProblemList = configuredRuleIdList
    .filter((ruleId) => !lintRuleIdList.includes(ruleId))
    .map((ruleId) => `"${ruleId}" is not a registered architecture rule`);
  const ignoreProblemList =
    config.ignorePatterns === undefined
      ? []
      : ['"ignorePatterns" is set; the ignore list of the architecture run lives in the runner'];

  return [
    ...missingProblemList,
    ...severityProblemList,
    ...unknownProblemList,
    ...getOverrideProblemList(config.overrides ?? []),
    ...ignoreProblemList,
  ];
};

export const checkConfigFixtureCase = ({ path }) => {
  const { config, lintRuleIdList } = JSON.parse(readFileSync(path, 'utf8'));

  return getConfigProblemList({ config, lintRuleIdList });
};

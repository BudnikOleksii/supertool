export const FIXTURE_NAMESPACE = 'contour-fixture';

export const ARCHITECTURE_NAMESPACE_LIST = [
  'package-boundaries',
  'slice-boundaries',
  'surfaces-boundaries',
  'state-boundaries',
  'adapter-boundaries',
  'next-boundaries',
  'strict-context',
  'api-boundaries',
  'code-conventions',
  'contour',
  FIXTURE_NAMESPACE,
];

const RULE_NAME_CHARACTER_CLASS = '[A-Za-z0-9_-]';

export const prepareArchitectureRulePattern = () =>
  new RegExp(
    `(?<![A-Za-z0-9_-])(?:${ARCHITECTURE_NAMESPACE_LIST.join('|')})/${RULE_NAME_CHARACTER_CLASS}+`,
    'gu',
  );

export const getArchitectureRuleNameList = (text) =>
  [...text.matchAll(prepareArchitectureRulePattern())].map(([ruleName]) => ruleName);

export const checkIsArchitectureRuleId = (ruleId) =>
  ARCHITECTURE_NAMESPACE_LIST.some((namespace) => ruleId.startsWith(`${namespace}/`));

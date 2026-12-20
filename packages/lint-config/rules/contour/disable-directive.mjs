import { getArchitectureRuleNameList } from '../namespaces.mjs';

const DIRECTIVE_PATTERN =
  /^[\s*]*(?<keyword>(?:oxlint|eslint)-disable(?:-next-line|-line)?)(?<rest>[\s\S]*)$/iu;
const DESCRIPTION_MARKER = '--';
const RULE_NAME_CHARACTER_PATTERN = /[A-Za-z0-9]/u;

const getRulePart = (rest) => {
  const markerIndex = rest.indexOf(DESCRIPTION_MARKER);

  if (markerIndex === -1) {
    return rest;
  }

  return rest.slice(0, markerIndex);
};

export const parseDisableDirective = (commentText) => {
  const match = DIRECTIVE_PATTERN.exec(commentText);

  if (match === null) {
    return undefined;
  }

  const rulePart = getRulePart(match.groups.rest);

  return {
    keyword: match.groups.keyword.toLowerCase(),
    blanket: !RULE_NAME_CHARACTER_PATTERN.test(rulePart),
    architectureRuleNameList: [...new Set(getArchitectureRuleNameList(rulePart))],
  };
};

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { CHECK_LIST, getLintRuleIdList } from '../rules/registry.mjs';
import { getConfigProblemList } from './config-severity.mjs';
import { ARCHITECTURE_CONFIG_PATH } from './paths.mjs';

const RULE_A = 'contour/no-unsanctioned-disable';
const RULE_B = 'state-boundaries/no-effector';
const LINT_RULE_ID_LIST = [RULE_A, RULE_B];

const check = (config) => getConfigProblemList({ config, lintRuleIdList: LINT_RULE_ID_LIST });

describe('getConfigProblemList', () => {
  it('accepts a config with every registered rule at error, with or without options', () => {
    expect(check({ rules: { [RULE_A]: ['error', { allowList: [] }], [RULE_B]: 'error' } })).toEqual(
      [],
    );
  });

  it.each(['warn', 'off', 0, 1, undefined])('rejects severity %j', (severity) => {
    expect(check({ rules: { [RULE_A]: 'error', [RULE_B]: severity } })).toHaveLength(1);
    expect(check({ rules: { [RULE_A]: 'error', [RULE_B]: [severity, {}] } })).toHaveLength(1);
  });

  it('rejects a registered rule that the config leaves out', () => {
    expect(check({ rules: { [RULE_A]: 'error' } })).toHaveLength(1);
    expect(check({})).toHaveLength(LINT_RULE_ID_LIST.length);
  });

  it('rejects a rule that is not registered', () => {
    const rules = { [RULE_A]: 'error', [RULE_B]: 'error' };

    expect(check({ rules: { ...rules, 'state-boundaries/typo': 'error' } })).toHaveLength(1);
    expect(check({ rules: { ...rules, 'no-console': 'error' } })).toHaveLength(1);
  });

  it('rejects an override that touches an architecture rule', () => {
    const actual = check({
      rules: { [RULE_A]: 'error', [RULE_B]: 'error' },
      overrides: [{ files: ['apps/**'], rules: { [RULE_B]: 'off' } }],
    });

    expect(actual).toHaveLength(1);
  });

  it('rejects ignorePatterns', () => {
    const actual = check({ rules: { [RULE_A]: 'error', [RULE_B]: 'error' }, ignorePatterns: [] });

    expect(actual).toHaveLength(1);
  });

  it('accepts the committed architecture config', () => {
    const config = JSON.parse(readFileSync(ARCHITECTURE_CONFIG_PATH, 'utf8'));

    expect(getConfigProblemList({ config, lintRuleIdList: getLintRuleIdList(CHECK_LIST) })).toEqual(
      [],
    );
  });
});

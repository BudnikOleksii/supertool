import { describe, expect, it } from 'vitest';

import { getModuleProblem } from './module-allow-list.mjs';

const MODULE_RULE_LIST = [
  { match: (source) => source === 'a', allowed: () => true, where: 'anywhere' },
  { match: (source) => source.startsWith('a'), allowed: () => false, where: 'nowhere' },
];

describe('getModuleProblem', () => {
  it('lets the first matching entry decide', () => {
    expect(getModuleProblem({ source: 'a', location: {}, moduleRuleList: MODULE_RULE_LIST })).toBe(
      undefined,
    );
    expect(getModuleProblem({ source: 'ab', location: {}, moduleRuleList: MODULE_RULE_LIST })).toBe(
      '"ab" is allowed only in nowhere.',
    );
  });

  it('ignores a module that no entry matches', () => {
    expect(
      getModuleProblem({ source: 'react', location: {}, moduleRuleList: MODULE_RULE_LIST }),
    ).toBeUndefined();
  });
});

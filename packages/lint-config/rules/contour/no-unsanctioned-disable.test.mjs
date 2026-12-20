import { describe, expect, it } from 'vitest';

import { getDirectiveProblemList } from './no-unsanctioned-disable.mjs';

const FILE = 'apps/money-tracker/src/proxy.ts';
const RULE = 'adapter-boundaries/console';
const ENTRY = { rule: RULE, file: FILE, reason: 'kept until the reporter adapter exists' };

const check = ({ commentText, allowList = [] }) =>
  getDirectiveProblemList({ commentText, line: 7, file: FILE, allowList });

describe('getDirectiveProblemList', () => {
  it('reports a disable comment without a rule list, with its line', () => {
    const actual = check({ commentText: ' oxlint-disable' });

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain('Line 7');
  });

  it('reports a disable comment without a rule list even when the file has allow-list entries', () => {
    expect(check({ commentText: ' oxlint-disable-next-line', allowList: [ENTRY] })).toHaveLength(1);
  });

  it('reports an architecture rule that has no allow-list entry', () => {
    const actual = check({ commentText: ` oxlint-disable-next-line ${RULE}` });

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain(RULE);
  });

  it('accepts an architecture rule allow-listed for this file', () => {
    expect(check({ commentText: ` oxlint-disable-next-line ${RULE}`, allowList: [ENTRY] })).toEqual(
      [],
    );
  });

  it('does not accept an entry of another file or of another rule', () => {
    const allowList = [
      { ...ENTRY, file: 'apps/money-tracker/src/other.ts' },
      { ...ENTRY, rule: 'state-boundaries/no-effector' },
    ];

    expect(check({ commentText: ` oxlint-disable-next-line ${RULE}`, allowList })).toHaveLength(1);
  });

  it('reports each architecture rule of a list that is not allow-listed', () => {
    const actual = check({
      commentText: ` oxlint-disable no-console, ${RULE}, state-boundaries/no-effector`,
      allowList: [ENTRY],
    });

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain('state-boundaries/no-effector');
  });

  it('ignores disable comments of ordinary rules and plain comments', () => {
    expect(check({ commentText: ' oxlint-disable-next-line no-console -- reason' })).toEqual([]);
    expect(check({ commentText: ' just a comment' })).toEqual([]);
  });
});

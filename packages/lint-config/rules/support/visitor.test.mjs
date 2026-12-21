import { describe, expect, it } from 'vitest';

import { checkIsModuleOf, combineVisitors } from './visitor.mjs';

describe('checkIsModuleOf', () => {
  it('matches the package and its sub-paths, not a package with a longer name', () => {
    expect(checkIsModuleOf('next', 'next')).toBe(true);
    expect(checkIsModuleOf('next/navigation', 'next')).toBe(true);
    expect(checkIsModuleOf('next-intl', 'next')).toBe(false);
  });
});

describe('combineVisitors', () => {
  it('calls every handler of a node type in order', () => {
    const callList = [];
    const visitor = combineVisitors(
      { Identifier: () => callList.push('first') },
      { Identifier: () => callList.push('second'), Literal: () => callList.push('literal') },
    );

    visitor.Identifier({});
    visitor.Literal({});

    expect(callList).toEqual(['first', 'second', 'literal']);
  });
});

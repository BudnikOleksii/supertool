import { describe, expect, it } from 'vitest';

import { findTypeaheadIndex } from './find-typeahead-index';

const LABEL_LIST = ['Food', 'Family', 'Transport', 'Їжа', 'Іграшки', 'Fees', 'A b', 'Apple'];

interface TypeaheadCase {
  name: string;
  query: string;
  current: string;
  expected: string | undefined;
}

const CASE_LIST: TypeaheadCase[] = [
  { name: 'the next match', query: 'f', current: 'Food', expected: 'Family' },
  { name: 'the first match after the last', query: 'f', current: 'Fees', expected: 'Food' },
  { name: 'the next match of a repeated letter', query: 'ff', current: 'Family', expected: 'Fees' },
  { name: 'the match of the whole string', query: 'fe', current: 'Food', expected: 'Fees' },
  { name: 'the current option that matches', query: 'fam', current: 'Family', expected: 'Family' },
  { name: 'a match in any case and alphabet', query: 'їЖ', current: 'Food', expected: 'Їжа' },
  { name: 'the current option after a space', query: 'a ', current: 'A b', expected: 'A b' },
  { name: 'the only match', query: 't', current: 'Transport', expected: 'Transport' },
  { name: 'nothing for an unknown string', query: 'fx', current: 'Food', expected: undefined },
  { name: 'nothing for an unknown letter', query: 'z', current: 'Food', expected: undefined },
];

describe('findTypeaheadIndex', () => {
  it.each(CASE_LIST)('finds $name', ({ query, current, expected }) => {
    const index = findTypeaheadIndex({
      labelList: LABEL_LIST,
      query,
      currentIndex: LABEL_LIST.indexOf(current),
    });

    expect(LABEL_LIST[index]).toBe(expected);
  });
});

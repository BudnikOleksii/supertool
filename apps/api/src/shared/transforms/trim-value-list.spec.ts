import { describe, expect, it } from 'vitest';

import { trimValueList } from './trim-value-list';

describe('trimValueList', () => {
  it('trims every text of a list and keeps the line breaks inside it', () => {
    expect(trimValueList({ value: ['  Chop  ', 'Boil\nand stir\n', '  '] })).toEqual([
      'Chop',
      'Boil\nand stir',
      '',
    ]);
  });

  it.each([null, undefined, ' text ', 1, { length: 1 }])('leaves %j as it is', (value) => {
    expect(trimValueList({ value })).toBe(value);
  });

  it('leaves an item that is not a text for the validators', () => {
    expect(trimValueList({ value: [null, 1] })).toEqual([null, 1]);
  });
});

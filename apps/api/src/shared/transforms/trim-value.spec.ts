import { describe, expect, it } from 'vitest';

import { trimValue } from './trim-value';

describe('trimValue', () => {
  it('trims the surrounding whitespace of a string', () => {
    expect(trimValue({ value: '  Ann \t' })).toBe('Ann');
  });

  it('keeps the inner whitespace', () => {
    expect(trimValue({ value: ' Ann  Marie ' })).toBe('Ann  Marie');
  });

  it('returns a value that is not a string unchanged', () => {
    const valueList = [undefined, null, 1, true, { name: ' Ann ' }];

    valueList.forEach((value) => {
      expect(trimValue({ value })).toBe(value);
    });
  });
});

import { describe, expect, it } from 'vitest';

import { checkIsRecord } from './check-is-record';

describe('checkIsRecord', () => {
  it.each([
    ['an empty object', {}],
    ['an object with a field', { code: 'CONFLICT' }],
  ])('accepts %s', (_name, value) => {
    expect(checkIsRecord(value)).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', [{ code: 'CONFLICT' }]],
    ['a text', 'CONFLICT'],
  ])('refuses %s', (_name, value) => {
    expect(checkIsRecord(value)).toBe(false);
  });
});

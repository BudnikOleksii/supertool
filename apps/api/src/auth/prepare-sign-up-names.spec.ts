import { describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { prepareSignUpNames } from './prepare-sign-up-names';

const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);
const TOO_LONG_NAME = 'a'.repeat(NAME_MAX_LENGTH + 1);
const LONGEST_EMOJI_NAME = '😀'.repeat(NAME_MAX_LENGTH);
const NUL_NAME = 'a\u0000b';

describe('prepareSignUpNames', () => {
  it('trims both names and composes the display name', () => {
    expect(prepareSignUpNames({ firstName: '  Ann ', lastName: ' Smith  ' })).toEqual({
      isValid: true,
      names: { firstName: 'Ann', lastName: 'Smith', name: 'Ann Smith' },
    });
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['empty', ''],
    ['only spaces', '  '],
  ])('turns a last name that is %s into null', (_case, lastName) => {
    expect(prepareSignUpNames({ firstName: 'Ann', lastName })).toEqual({
      isValid: true,
      names: { firstName: 'Ann', lastName: null, name: 'Ann' },
    });
  });

  it.each([
    ['100 characters with spaces around them', `  ${LONGEST_NAME} `, LONGEST_NAME],
    ['100 emojis', LONGEST_EMOJI_NAME, LONGEST_EMOJI_NAME],
  ])('accepts names of %s', (_case, value, storedName) => {
    expect(prepareSignUpNames({ firstName: value, lastName: value })).toEqual({
      isValid: true,
      names: { firstName: storedName, lastName: storedName, name: `${storedName} ${storedName}` },
    });
  });

  describe.each(['firstName', 'lastName'])('%s', (field) => {
    it.each([
      [
        'is too long',
        TOO_LONG_NAME,
        `${field} must be shorter than or equal to ${NAME_MAX_LENGTH} characters`,
      ],
      ['has U+0000', NUL_NAME, `${field} must not contain the character U+0000`],
      ['is not a text', 1, `${field} must be a string`],
    ])('is refused when it %s', (_case, value, message) => {
      expect(prepareSignUpNames({ firstName: 'Ann', lastName: 'Smith', [field]: value })).toEqual({
        isValid: false,
        message,
      });
    });
  });

  it.each([
    ['null', null, 'firstName must be a string'],
    ['empty', '', 'firstName must be longer than or equal to 1 characters'],
    ['only spaces', '   ', 'firstName must be longer than or equal to 1 characters'],
  ])('refuses a first name that is %s', (_case, firstName, message) => {
    expect(prepareSignUpNames({ firstName, lastName: 'Smith' })).toEqual({
      isValid: false,
      message,
    });
  });
});

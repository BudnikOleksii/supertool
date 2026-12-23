import { describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import type { ProfileFormValues, StoredNames } from './profile-form-schema';

import { createProfileFormSchema, toUpdateProfileInput } from './profile-form-schema';

const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);
const NAMED: StoredNames = { firstName: 'Ann', lastName: 'Smith' };
const NAMELESS: StoredNames = { firstName: null, lastName: null };

const buildValues = (names: Partial<ProfileFormValues>): ProfileFormValues => ({
  firstName: '',
  lastName: '',
  locale: 'en',
  ...names,
});

const getErrorList = (storedNames: StoredNames, names: Partial<ProfileFormValues>) =>
  createProfileFormSchema(storedNames)
    .safeParse(buildValues(names))
    .error?.issues.map(({ path, message }) => [path.join('.'), message]);

describe('createProfileFormSchema', () => {
  it('requires the first name of a user who has one', () => {
    expect(getErrorList(NAMED, { firstName: ' ', lastName: 'Smith' })).toEqual([
      ['firstName', 'firstNameRequired'],
    ]);
  });

  it('accepts a missing first name while the names stay as they are stored', () => {
    expect(getErrorList(NAMELESS, {})).toBeUndefined();
    expect(getErrorList({ firstName: '', lastName: 'Smith' }, { lastName: 'Smith ' })).toBe(
      undefined,
    );
  });

  it('requires the first name when only the last name is new', () => {
    expect(getErrorList(NAMELESS, { lastName: 'Smith' })).toEqual([
      ['firstName', 'firstNameRequired'],
    ]);
  });

  it('accepts names up to the limit of the API and names a longer one', () => {
    expect(
      getErrorList(NAMED, { firstName: ` ${LONGEST_NAME} `, lastName: LONGEST_NAME }),
    ).toBeUndefined();
    expect(
      getErrorList(NAMED, { firstName: `${LONGEST_NAME}a`, lastName: `${LONGEST_NAME}a` }),
    ).toEqual([
      ['firstName', 'nameTooLong'],
      ['lastName', 'nameTooLong'],
    ]);
  });
});

describe('toUpdateProfileInput', () => {
  it('leaves both names out when there is no first name', () => {
    expect(toUpdateProfileInput(buildValues({ lastName: 'Smith' }))).toEqual({ locale: 'en' });
  });

  it('keeps an emptied last name, which clears the stored one', () => {
    expect(toUpdateProfileInput(buildValues({ firstName: 'Ann' }))).toEqual({
      firstName: 'Ann',
      lastName: '',
      locale: 'en',
    });
  });
});

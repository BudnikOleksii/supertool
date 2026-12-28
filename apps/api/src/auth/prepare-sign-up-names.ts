import { isString, maxLength, minLength } from 'class-validator';

import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { composeFullName } from '@supertool/core/src/primitives/full-name/full-name';

import { trimValue } from '../shared/transforms/trim-value';
import { checkIsNulFree, formatNulFreeMessage } from '../shared/validators/is-nul-free.decorator';

interface SignUpNamesInput {
  firstName?: unknown;
  lastName?: unknown;
}

interface SignUpNames {
  firstName: string;
  lastName: string | null;
  name: string;
}

type SignUpNamesResult =
  | { isValid: true; names: SignUpNames }
  | { isValid: false; message: string };

type ParsedName = { isValid: true; value: string } | { isValid: false; message: string };

const parseName = (field: keyof SignUpNamesInput, value: unknown): ParsedName => {
  if (!isString(value)) {
    return { isValid: false, message: `${field} must be a string` };
  }

  if (!maxLength(value, NAME_MAX_LENGTH)) {
    return {
      isValid: false,
      message: `${field} must be shorter than or equal to ${NAME_MAX_LENGTH} characters`,
    };
  }

  if (!checkIsNulFree(value)) {
    return { isValid: false, message: formatNulFreeMessage(field) };
  }

  return { isValid: true, value };
};

export const prepareSignUpNames = (input: SignUpNamesInput): SignUpNamesResult => {
  const firstName = parseName('firstName', trimValue({ value: input.firstName }));

  if (!firstName.isValid) {
    return firstName;
  }

  if (!minLength(firstName.value, NAME_MIN_LENGTH)) {
    return {
      isValid: false,
      message: `firstName must be longer than or equal to ${NAME_MIN_LENGTH} characters`,
    };
  }

  const lastName = parseName('lastName', trimValue({ value: input.lastName ?? '' }));

  if (!lastName.isValid) {
    return lastName;
  }

  const storedLastName = lastName.value === '' ? null : lastName.value;

  return {
    isValid: true,
    names: {
      firstName: firstName.value,
      lastName: storedLastName,
      name: composeFullName(firstName.value, storedLastName),
    },
  };
};

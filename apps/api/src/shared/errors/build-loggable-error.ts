import { DatabaseError } from 'pg';

import type { ErrorLike } from './describe-error';

import { checkIsErrorLike, describeError, getDatabaseFields } from './describe-error';
import { redactFailedQueryText } from './redact-failed-query-text';

type ConvertError = (error: ErrorLike) => unknown;

const convertValue = (value: unknown, convertError: ConvertError): unknown => {
  if (typeof value === 'string') {
    return redactFailedQueryText(value);
  }

  if (Array.isArray(value)) {
    return value.map((item: unknown) => convertValue(item, convertError));
  }

  return checkIsErrorLike(value) ? convertError(value) : value;
};

const setHiddenField = (target: object, key: string, value: unknown): void => {
  Object.defineProperty(target, key, {
    value,
    configurable: true,
    enumerable: false,
    writable: true,
  });
};

const getNestedErrorList = (error: ErrorLike): unknown =>
  'errors' in error && Array.isArray(error.errors) ? error.errors : undefined;

const writeDescription = ({
  source,
  target,
  convertError,
}: {
  source: ErrorLike;
  target: object;
  convertError: ConvertError;
}): void => {
  const nestedErrorList = getNestedErrorList(source);
  const { message, stack, fieldMap } = describeError(source);

  setHiddenField(target, 'message', message);
  setHiddenField(target, 'stack', stack);
  if ('cause' in source) {
    const { cause } = source;
    setHiddenField(
      target,
      'cause',
      typeof cause === 'function' ? undefined : convertValue(cause, convertError),
    );
  }
  if (nestedErrorList !== undefined) {
    setHiddenField(target, 'errors', convertValue(nestedErrorList, convertError));
  }
  Object.entries(fieldMap).forEach(([key, value]) => {
    Object.defineProperty(target, key, {
      value: convertValue(value, convertError),
      configurable: true,
      enumerable: true,
      writable: true,
    });
  });
};

const createErrorCopier = (): ((error: ErrorLike) => Error) => {
  const copyBySource = new Map<ErrorLike, Error>();

  const copyError = (source: ErrorLike): Error => {
    const knownCopy = copyBySource.get(source);
    if (knownCopy !== undefined) {
      return knownCopy;
    }

    const copy = new Error(source.message);
    copyBySource.set(source, copy);
    setHiddenField(copy, 'constructor', source.constructor);
    writeDescription({ source, target: copy, convertError: copyError });

    return copy;
  };

  return copyError;
};

export const getCauseList = (error: ErrorLike): ErrorLike[] => {
  const causeSet = new Set<ErrorLike>([error]);
  let { cause } = error;
  while (checkIsErrorLike(cause) && !causeSet.has(cause)) {
    causeSet.add(cause);
    ({ cause } = cause);
  }

  return [...causeSet].slice(1);
};

const findDatabaseCause = (error: ErrorLike): DatabaseError | undefined =>
  getCauseList(error).find((cause) => cause instanceof DatabaseError);

export const buildLoggableError = (error: ErrorLike): Error => {
  const copy = createErrorCopier()(error);
  const databaseCause = findDatabaseCause(error);

  return databaseCause === undefined
    ? copy
    : Object.assign(copy, { databaseError: getDatabaseFields(databaseCause) });
};

export const buildLoggableValue = (value: unknown): unknown =>
  convertValue(value, buildLoggableError);

export const redactErrorInPlace = (error: ErrorLike): void => {
  const redactedSet = new Set<ErrorLike>();

  const redactError = (source: ErrorLike): ErrorLike => {
    if (!redactedSet.has(source)) {
      redactedSet.add(source);
      const { fieldMap } = describeError(source);
      writeDescription({ source, target: source, convertError: redactError });
      Object.keys(source)
        .filter((key) => !(key in fieldMap))
        .forEach((key) => Reflect.deleteProperty(source, key));
    }

    return source;
  };

  redactError(error);
};

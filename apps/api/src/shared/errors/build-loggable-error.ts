import { DatabaseError } from 'pg';

import type { ErrorLike } from './describe-error';

import {
  checkIsErrorLike,
  DESCRIBED_FIELD_SET,
  describeError,
  getDatabaseFields,
} from './describe-error';
import { redactFailedQueryText } from './redact-failed-query-text';

type ConvertError = (error: ErrorLike) => unknown;
type ConvertValue = (value: unknown) => unknown;

const setField = ({
  target,
  key,
  value,
  enumerable,
}: {
  target: object;
  key: string;
  value: unknown;
  enumerable: boolean;
}): void => {
  Object.defineProperty(target, key, { value, configurable: true, enumerable, writable: true });
};

const checkIsPlainObject = (value: object): boolean => {
  const prototype: unknown = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
};

const createValueConverter = (convertError: ConvertError): ConvertValue => {
  const copyBySource = new Map<object, object>();

  const copyFields = (source: object, copy: object): object => {
    copyBySource.set(source, copy);
    Object.entries(source).forEach(([key, value]) => {
      setField({ target: copy, key, value: convertValue(value), enumerable: true });
    });

    return copy;
  };

  const convertObject = (source: object): unknown => {
    if (checkIsErrorLike(source)) {
      return convertError(source);
    }

    if (Array.isArray(source)) {
      return copyBySource.get(source) ?? copyFields(source, []);
    }

    return checkIsPlainObject(source)
      ? (copyBySource.get(source) ?? copyFields(source, {}))
      : source;
  };

  const convertValue: ConvertValue = (value) => {
    if (typeof value === 'string') {
      return redactFailedQueryText(value);
    }

    return typeof value === 'object' && value !== null ? convertObject(value) : value;
  };

  return convertValue;
};

const writeDescription = ({
  source,
  target,
  convertValue,
}: {
  source: ErrorLike;
  target: object;
  convertValue: ConvertValue;
}): void => {
  const { message, stack, fieldMap } = describeError(source);
  const setDescribedField = (key: string, value: unknown): void => {
    const enumerable = Object.prototype.propertyIsEnumerable.call(source, key);
    setField({ target, key, value, enumerable });
  };

  setDescribedField('message', message);
  setDescribedField('stack', stack);
  if ('cause' in source) {
    const { cause } = source;
    setDescribedField('cause', typeof cause === 'function' ? undefined : convertValue(cause));
  }
  if ('errors' in source) {
    setDescribedField('errors', convertValue(source.errors));
  }
  Object.entries(fieldMap).forEach(([key, value]) => {
    setField({ target, key, value: convertValue(value), enumerable: true });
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
    setField({
      target: copy,
      key: 'constructor',
      value: source.constructor,
      enumerable: false,
    });
    writeDescription({ source, target: copy, convertValue });

    return copy;
  };
  const convertValue = createValueConverter(copyError);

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
  createValueConverter(buildLoggableError)(value);

export const redactErrorInPlace = (error: ErrorLike): void => {
  const redactedSet = new Set<ErrorLike>();

  const redactError = (source: ErrorLike): ErrorLike => {
    if (!redactedSet.has(source)) {
      redactedSet.add(source);
      const { fieldMap } = describeError(source);
      writeDescription({ source, target: source, convertValue });
      Object.keys(source)
        .filter((key) => !(key in fieldMap) && !DESCRIBED_FIELD_SET.has(key))
        .forEach((key) => Reflect.deleteProperty(source, key));
    }

    return source;
  };
  const convertValue = createValueConverter(redactError);

  redactError(error);
};

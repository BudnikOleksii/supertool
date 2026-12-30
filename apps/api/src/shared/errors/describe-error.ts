import { DatabaseError } from 'pg';

import {
  buildFailedQueryText,
  REDACTED_TEXT,
  redactFailedQueryText,
} from './redact-failed-query-text';

const DATABASE_FIELD_LIST = [
  'code',
  'severity',
  'schema',
  'table',
  'column',
  'dataType',
  'constraint',
  'routine',
] as const;
const DATA_EXCEPTION_CLASS = '22';
const QUOTED_VALUE_PATTERN = /".*"/su;
export const DESCRIBED_FIELD_SET: ReadonlySet<string> = new Set(['message', 'stack', 'cause']);

export interface ErrorLike {
  message: string;
  stack?: string | undefined;
  cause?: unknown;
}

interface FailedQuery extends ErrorLike {
  query: string;
}

type FieldMap = Record<string, unknown>;

interface ErrorDescription {
  message: string;
  stack: string | undefined;
  fieldMap: FieldMap;
}

export const checkIsErrorLike = (value: unknown): value is ErrorLike =>
  typeof value === 'object' &&
  value !== null &&
  'message' in value &&
  typeof value.message === 'string';

const checkIsFailedQuery = (error: ErrorLike): error is FailedQuery =>
  'params' in error && 'query' in error && typeof error.query === 'string';

const replaceMessageInStack = (
  { stack, message }: ErrorLike,
  newMessage: string,
): string | undefined => {
  const messageIndex = stack?.indexOf(message) ?? 0;

  return stack === undefined || messageIndex < 0
    ? undefined
    : `${stack.slice(0, messageIndex)}${newMessage}${stack.slice(messageIndex + message.length)}`;
};

export const getDatabaseFields = (error: DatabaseError): FieldMap =>
  Object.fromEntries(
    DATABASE_FIELD_LIST.map((field) => [field, error[field]]).filter(
      ([, value]) => value !== undefined,
    ),
  );

const describeFailedQuery = (error: FailedQuery): ErrorDescription => {
  const message = buildFailedQueryText(error.query);

  return {
    message,
    stack: replaceMessageInStack(error, message),
    fieldMap: { query: error.query },
  };
};

const describeDatabaseError = (error: DatabaseError): ErrorDescription => {
  const message =
    error.code?.startsWith(DATA_EXCEPTION_CLASS) === true
      ? error.message.replace(QUOTED_VALUE_PATTERN, REDACTED_TEXT)
      : error.message;

  return {
    message,
    stack: replaceMessageInStack(error, message),
    fieldMap: getDatabaseFields(error),
  };
};

const getEnumerableKeyList = (target: object, hiddenKeyList: string[] = []): string[] => {
  const prototype: unknown = Object.getPrototypeOf(target);
  const ownKeyList = Object.keys(target).filter((key) => !hiddenKeyList.includes(key));

  return typeof prototype === 'object' && prototype !== null
    ? [
        ...ownKeyList,
        ...getEnumerableKeyList(prototype, [
          ...hiddenKeyList,
          ...Object.getOwnPropertyNames(target),
        ]),
      ]
    : ownKeyList;
};

const getEnumerableFields = (error: ErrorLike): FieldMap =>
  Object.fromEntries(
    getEnumerableKeyList(error)
      .filter((key) => !DESCRIBED_FIELD_SET.has(key))
      .map((key) => [key, Reflect.get(error, key)]),
  );

const describeOtherError = (error: ErrorLike): ErrorDescription => {
  const message = redactFailedQueryText(error.message);

  return {
    message,
    stack:
      message === error.message
        ? error.stack && redactFailedQueryText(error.stack)
        : replaceMessageInStack(error, message),
    fieldMap: getEnumerableFields(error),
  };
};

export const describeError = (error: ErrorLike): ErrorDescription => {
  if (checkIsFailedQuery(error)) {
    return describeFailedQuery(error);
  }

  return error instanceof DatabaseError ? describeDatabaseError(error) : describeOtherError(error);
};

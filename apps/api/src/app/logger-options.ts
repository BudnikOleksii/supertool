import type { Options } from 'pino-http';

import { stdSerializers } from 'pino';

import type { Env } from './env.schema';

import { buildLoggableError, buildLoggableValue } from '../shared/errors/build-loggable-error';
import { checkIsErrorLike } from '../shared/errors/describe-error';
import { REDACTED_TEXT, redactFailedQueryText } from '../shared/errors/redact-failed-query-text';
import { checkIsRecord } from '../shared/transaction-import/check-is-record';
import { checkIsSearchName, redactSearchOfUrl } from './redact-search-of-url';

const SECRET_HEADER_PATH_LIST = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];
const REFERER_HEADER = 'referer';

type LogMethodHook = NonNullable<NonNullable<Options['hooks']>['logMethod']>;

const serializeUrl = (url: unknown): unknown =>
  typeof url === 'string' ? redactSearchOfUrl(url) : url;

const serializeText = (text: unknown): unknown =>
  typeof text === 'string' ? redactFailedQueryText(text) : text;

const serializeQuery = (query: unknown): unknown =>
  checkIsRecord(query)
    ? Object.fromEntries(
        Object.entries(query).map(([name, value]) => [
          name,
          checkIsSearchName(name) ? REDACTED_TEXT : value,
        ]),
      )
    : query;

const serializeHeaders = (headers: unknown): unknown =>
  checkIsRecord(headers) && REFERER_HEADER in headers
    ? { ...headers, [REFERER_HEADER]: serializeUrl(headers[REFERER_HEADER]) }
    : headers;

const getOriginalError = (value: unknown): unknown =>
  !(value instanceof Error) && checkIsRecord(value) && checkIsErrorLike(value['raw'])
    ? value['raw']
    : value;

const serializeError = (value: unknown): unknown => {
  const loggableValue = buildLoggableValue(getOriginalError(value));

  return loggableValue instanceof Error ? stdSerializers.err(loggableValue) : loggableValue;
};

const serializeRequest = (request: unknown): unknown =>
  checkIsRecord(request)
    ? {
        ...request,
        ...(Object.hasOwn(request, 'url') && { url: serializeUrl(request['url']) }),
        ...(Object.hasOwn(request, 'query') && { query: serializeQuery(request['query']) }),
        ...(Object.hasOwn(request, 'headers') && { headers: serializeHeaders(request['headers']) }),
      }
    : request;

const getErrorOfLogCall = (subject: unknown): unknown => {
  if (subject instanceof Error) {
    return subject;
  }

  return checkIsRecord(subject) && subject['msg'] === undefined ? subject['err'] : undefined;
};

const addTextOfError: LogMethodHook = function addTextOfError(argumentList, method) {
  const [subject, text]: unknown[] = argumentList;
  const error = text === undefined ? getErrorOfLogCall(subject) : undefined;

  if (checkIsErrorLike(error)) {
    Reflect.apply(method, this, [subject, buildLoggableError(error).message]);
  } else {
    Reflect.apply(method, this, argumentList);
  }
};

export const buildLoggerOptions = (env: Pick<Env, 'NODE_ENV'>): Options => ({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: SECRET_HEADER_PATH_LIST,
  serializers: {
    err: serializeError,
    msg: serializeText,
    req: serializeRequest,
    url: serializeUrl,
  },
  hooks: { logMethod: addTextOfError },
});

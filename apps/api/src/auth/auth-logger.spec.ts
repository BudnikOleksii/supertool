import { APIError } from 'better-auth/api';
import { DrizzleQueryError } from 'drizzle-orm';
import { inspect } from 'node:util';
import { DatabaseError } from 'pg';
import { pino } from 'pino';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildLoggerOptions } from '../app/logger-options';
import { createAuthErrorHandler, createAuthLog } from './auth-logger';
import { runWithAuthRequest } from './auth-request-context';

const SECRET = 'person@example.com';
const MESSAGE_LENGTH = 100;
const DEFAULT_TEXT = 'better-auth error';
const REQUEST = { method: 'POST', originalUrl: '/api/v1/auth/sign-in/email?token=secret-token' };
const LOGGED_REQUEST = { method: 'POST', url: '/api/v1/auth/sign-in/email' };

const lineList: string[] = [];
const logger = pino(buildLoggerOptions({ NODE_ENV: 'test' }), {
  write: (line: string) => {
    lineList.push(line);
  },
});
const log = createAuthLog(logger);
const handleError = createAuthErrorHandler(logger);

const buildFailedQuery = (): DrizzleQueryError =>
  new DrizzleQueryError(
    'select "id" from "users" where "email" = $1',
    [SECRET],
    Object.assign(new DatabaseError('refused by the test', MESSAGE_LENGTH, 'error'), {
      code: '42P01',
      detail: SECRET,
    }),
  );

const getOnlyLine = (): Record<string, unknown> => {
  expect(lineList).toHaveLength(1);
  expect(lineList[0]).not.toContain(SECRET);
  expect(lineList[0]).not.toContain('secret-token');

  return JSON.parse(lineList[0] ?? '') as Record<string, unknown>;
};

const LOGGED_ERROR = { type: 'DrizzleQueryError', databaseError: { code: '42P01' } };

beforeEach(() => {
  lineList.length = 0;
});

describe('createAuthLog', () => {
  it('writes an error that is the only argument', () => {
    Reflect.apply(log, undefined, ['error', buildFailedQuery()]);

    expect(getOnlyLine()).toMatchObject({ msg: DEFAULT_TEXT, err: LOGGED_ERROR });
  });

  it('writes a text with its error, on the given level', () => {
    log('warn', 'Failed to create user', { provider: 'email' }, buildFailedQuery());

    expect(getOnlyLine()).toMatchObject({
      level: pino.levels.values['warn'],
      msg: 'Failed to create user',
      err: LOGGED_ERROR,
    });
  });

  it('writes the default text for an empty one', () => {
    log('error', '', buildFailedQuery());

    expect(getOnlyLine()).toMatchObject({ msg: DEFAULT_TEXT, err: LOGGED_ERROR });
  });

  it('writes the message of a failed query without its values', () => {
    log('error', buildFailedQuery().message);

    const line = getOnlyLine();
    expect(line['msg']).toContain('params: [Redacted]');
    expect(line).not.toHaveProperty('err');
  });

  it('names the request in its context, without the query string', () => {
    runWithAuthRequest(REQUEST, () => log('error', 'failed', buildFailedQuery()));

    expect(getOnlyLine()).toMatchObject({ req: LOGGED_REQUEST, err: LOGGED_ERROR });
  });

  it('names no request without a context', () => {
    log('error', 'failed', buildFailedQuery());

    expect(getOnlyLine()).not.toHaveProperty('req');
  });
});

describe('createAuthErrorHandler', () => {
  it('logs the error, then cleans the same object and names the request on it', () => {
    const error = buildFailedQuery();

    runWithAuthRequest(REQUEST, () => handleError(error));

    expect(getOnlyLine()).toMatchObject({ req: LOGGED_REQUEST, err: LOGGED_ERROR });
    const output = inspect(error);
    expect(output).not.toContain(SECRET);
    expect(output).toContain('refused by the test');
    expect(error).toHaveProperty('request', {
      method: 'POST',
      path: '/api/v1/auth/sign-in/email',
    });
  });

  it('adds no request to an error without a context', () => {
    const error = buildFailedQuery();

    handleError(error);

    expect(getOnlyLine()).not.toHaveProperty('req');
    expect(error).not.toHaveProperty('request');
  });

  it('logs an APIError with the status 500 and does not change it', () => {
    const cause = buildFailedQuery();
    const error = new APIError('INTERNAL_SERVER_ERROR', { message: 'failed', cause });

    handleError(error);

    expect(getOnlyLine()).toMatchObject({ err: { type: expect.stringContaining('APIError') } });
    expect(cause.params).toEqual([SECRET]);
  });

  it('does not log an APIError with another status', () => {
    handleError(new APIError('UNPROCESSABLE_ENTITY', { message: 'refused' }));

    expect(lineList).toEqual([]);
  });

  it('logs a thrown value that is no error', () => {
    handleError('stopped');

    expect(getOnlyLine()).toMatchObject({ msg: DEFAULT_TEXT, err: 'stopped' });
  });
});

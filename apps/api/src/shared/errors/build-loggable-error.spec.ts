import { InternalServerErrorException } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { inspect } from 'node:util';
import { DatabaseError } from 'pg';
import { stdSerializers } from 'pino';
import { describe, expect, it } from 'vitest';

import { buildLoggableError, buildLoggableValue, redactErrorInPlace } from './build-loggable-error';

const QUERY = 'insert into "transactions" ("note") values ($1)';
const VALUE = 'secret note\n    at place (file.ts:1:1)\nsecret end';
const SECRET_LIST = ['secret note', 'place (file.ts:1:1)', 'secret end'];
const MESSAGE_LENGTH = 100;
const STACK_LINE_PATTERN = /\n\s+at .+build-loggable-error\.spec\.ts:\d+:\d+/u;

const buildDatabaseError = (
  message = 'refused by a check',
  fields: Partial<DatabaseError> = {},
): DatabaseError =>
  Object.assign(new DatabaseError(message, MESSAGE_LENGTH, 'error'), {
    severity: 'ERROR',
    code: '23514',
    table: 'transactions',
    constraint: 'transactions_amount_positive',
    detail: `Failing row contains (${VALUE}).`,
    where: `COPY transactions, line 1: "${VALUE}"`,
    hint: VALUE,
    internalQuery: VALUE,
    ...fields,
  });

const buildFailedQuery = (cause: Error = buildDatabaseError()): DrizzleQueryError =>
  new DrizzleQueryError(QUERY, [VALUE], cause);

const getOutput = (error: unknown): string =>
  `${JSON.stringify(stdSerializers.err(error as Error))}${inspect(error, { showHidden: true })}`;

const expectNoSecret = (error: unknown): void => {
  const output = getOutput(error);
  expect(SECRET_LIST.filter((secret) => output.includes(secret))).toEqual([]);
};

const expectNoDeepSecret = (value: unknown): void => {
  expect(inspect(value, { depth: null, showHidden: true })).not.toContain('secret note');
};

const buildCircularError = (): Error & { info: Record<string, unknown> } => {
  const info: Record<string, unknown> = { error: buildFailedQuery() };
  const list: unknown[] = [info];
  list.push(list);
  const error = Object.assign(new Error('outer'), { info });
  Object.assign(info, { info, list, outer: error });

  return error;
};

describe('buildLoggableError of a failed query', () => {
  it('keeps the query, the stack and the database fields, and drops every value', () => {
    const copy = buildLoggableError(buildFailedQuery());

    expectNoSecret(copy);
    expect(copy.message).toBe(`Failed query: ${QUERY}\nparams: [Redacted]`);
    expect(copy.stack).toMatch(STACK_LINE_PATTERN);
    const databaseFields = {
      code: '23514',
      severity: 'ERROR',
      table: 'transactions',
      constraint: 'transactions_amount_positive',
    };
    expect({ ...copy }).toEqual({
      query: QUERY,
      cause: copy.cause,
      databaseError: databaseFields,
    });
    expect({ ...(copy.cause as Error) }).toStrictEqual(databaseFields);
    expect(stdSerializers.err(copy)).toMatchObject({
      type: 'DrizzleQueryError',
      message: `Failed query: ${QUERY}\nparams: [Redacted]: refused by a check`,
    });
  });

  it('leaves its input as it is', () => {
    const error = buildFailedQuery();
    const outputBefore = inspect(error, { showHidden: true });

    buildLoggableError(error);

    expect(inspect(error, { showHidden: true })).toBe(outputBefore);
  });

  it.each([undefined, `Error: another message ${VALUE}`])(
    'leaves out a stack that does not hold the message (%#)',
    (stack) => {
      const error = Object.assign(buildFailedQuery(), { stack });

      const copy = buildLoggableError(error);

      expect(copy.stack).toBeUndefined();
      expectNoSecret(copy);
    },
  );

  it.each([
    [
      'invalid input syntax for type numeric: "secret"',
      'invalid input syntax for type numeric: [Redacted]',
    ],
    [
      'value "secret "quoted"\nsecret" is out of range for type integer',
      'value [Redacted] is out of range for type integer',
    ],
  ])('replaces the quoted value of a data exception (%#)', (message, expectedMessage) => {
    const copy = buildLoggableError(buildDatabaseError(message, { code: '22P02' }));

    expect(copy.message).toBe(expectedMessage);
    expect(getOutput(copy)).not.toContain('secret');
    expect(copy.stack).toMatch(STACK_LINE_PATTERN);
  });

  it('keeps the quoted name of a table in another class of errors', () => {
    const message = 'relation "users" does not exist';

    expect(buildLoggableError(buildDatabaseError(message, { code: '42P01' })).message).toBe(
      message,
    );
  });
});

describe('buildLoggableError of an error around a failed query', () => {
  it('drops the values of a cause, of a list of errors and of a field', () => {
    const error = Object.assign(new AggregateError([buildFailedQuery()], 'outer'), {
      cause: new Error('middle', { cause: buildFailedQuery() }),
      reason: buildFailedQuery(),
      text: buildFailedQuery().message,
    });

    const copy = buildLoggableError(error);

    expectNoSecret(copy);
    expect(copy).toMatchObject({ databaseError: { code: '23514' } });
    expect(stdSerializers.err(copy)).toMatchObject({
      type: 'AggregateError',
      message: expect.stringContaining('outer: middle: Failed query: '),
      aggregateErrors: [{ type: 'DrizzleQueryError' }],
    });
  });

  it('drops the values of a message that was copied from a failed query', () => {
    const copy = buildLoggableError(new Error(`Import: ${buildFailedQuery().message}`));

    expectNoSecret(copy);
    expect(copy.message).toBe(`Import: Failed query: ${QUERY}\nparams: [Redacted]`);
    expect(copy.stack).toMatch(STACK_LINE_PATTERN);
  });

  it('drops the values of a stack that repeats a failed query', () => {
    const error = Object.assign(new Error('outer'), { stack: buildFailedQuery().stack });

    expectNoSecret(buildLoggableError(error));
  });

  it.each([
    ['hidden', new Error('outer', { cause: () => buildFailedQuery() })],
    ['enumerable', Object.assign(new Error('outer'), { cause: () => buildFailedQuery() })],
  ])('leaves out a cause that is a function (%s)', (_name, error) => {
    const copy = buildLoggableError(error);

    expect(copy.cause).toBeUndefined();
    expectNoSecret(copy);
  });

  it.each([
    ['an object', () => ({ error: buildFailedQuery() })],
    [
      'an object without a prototype',
      () => Object.assign(Object.create(null) as object, { error: buildFailedQuery() }),
    ],
    ['an object in a list in an object', () => ({ list: [{ error: buildFailedQuery() }] })],
    ['a text of an object', () => ({ text: buildFailedQuery().message })],
  ])('drops the values inside %s, in the copy and in place', (_name, buildInfo) => {
    const error = Object.assign(new Error('outer'), { info: buildInfo() });

    expectNoSecret(buildLoggableError(error));
    expect(getOutput(error)).toContain('secret note');
    redactErrorInPlace(error);
    expectNoSecret(error);
  });

  it('drops the values of the options that an HttpException keeps', () => {
    const error = new InternalServerErrorException('failed', { cause: buildFailedQuery() });

    const copy = buildLoggableError(error);

    expectNoSecret(copy);
    expect(stdSerializers.err(copy)).toMatchObject({
      type: 'InternalServerErrorException',
      options: { cause: { query: QUERY, cause: { code: '23514' } } },
      databaseError: { code: '23514' },
    });
    redactErrorInPlace(error);
    expectNoSecret(error);
  });

  it('ends on objects and lists that are circular', () => {
    const error = buildCircularError();

    const copy = buildLoggableError(error) as typeof error;

    expect(copy.info['info']).toBe(copy.info);
    expect(copy.info['outer']).toBe(copy);
    expectNoDeepSecret(copy);
    expectNoDeepSecret(buildLoggableValue(error.info));
    redactErrorInPlace(error);
    expectNoDeepSecret(error);
  });

  it('ends on causes that are circular', () => {
    const inner = new Error('inner');
    const outer = new Error('outer', { cause: inner });
    inner.cause = outer;

    const copy = buildLoggableError(outer);

    expect(stdSerializers.err(copy).message).toBe('outer: inner: outer: ...');
  });
});

describe('buildLoggableError of an error that is no failed query', () => {
  it('gives the same line as without it', () => {
    const error = Object.assign(
      new TypeError('wrong "quoted" text', { cause: new Error('reason') }),
      {
        status: 1,
        body: { code: 'WRONG', message: ['not a text'], issueList: [{ message: 'too long' }] },
        issueList: [{ message: 'too long', path: 'note' }],
        date: new Date(0),
        nothing: null,
      },
    );
    const copy = buildLoggableError(error);

    const lineBefore = JSON.stringify(stdSerializers.err(error));
    expect(JSON.stringify(stdSerializers.err(copy))).toBe(lineBefore);
  });

  it.each([
    ['only a text as query', { query: 'a=1' }],
    ['params and a query that is no text', { params: { id: '1' }, query: { page: '1' } }],
  ])('keeps the message and the fields of an error with %s', (_name, fields) => {
    const copy = buildLoggableError(Object.assign(new Error('refused'), fields));

    expect(copy.message).toBe('refused');
    expect({ ...copy }).toEqual(fields);
  });

  it('keeps an inherited field and hides one that the error hides', () => {
    const original = Object.assign(new Error('lost'), { code: 'ECONNRESET', client: 'secret' });
    const error: Error = Object.create(original, { client: { value: 'hidden' } });

    expect({ ...buildLoggableError(error) }).toEqual({ code: 'ECONNRESET' });
  });
});

describe('buildLoggableValue', () => {
  it('cleans a text and keeps a value that is no error', () => {
    expect(buildLoggableValue(buildFailedQuery().message)).toBe(
      `Failed query: ${QUERY}\nparams: [Redacted]`,
    );
    expect(buildLoggableValue({ status: 1 })).toEqual({ status: 1 });
    expect(buildLoggableValue({ message: 1 })).toEqual({ message: 1 });
    expect(buildLoggableValue(null)).toBeNull();
  });
});

describe('redactErrorInPlace', () => {
  it('keeps the fields of an object that has a message', () => {
    const issue = { message: 'too long', cause: 'a limit', path: 'note' };

    redactErrorInPlace(Object.assign(new Error('outer'), { info: { issue } }));

    expect({ ...issue }).toEqual({ message: 'too long', cause: 'a limit', path: 'note' });
  });

  it('adds no cause to an error without one', () => {
    const error = new Error('outer');

    redactErrorInPlace(error);

    expect(Object.hasOwn(error, 'cause')).toBe(false);
  });

  it('drops the values of the same object and of its causes', () => {
    const cause = buildDatabaseError();
    const failedQuery = buildFailedQuery(cause);
    const error = Object.assign(new Error('outer', { cause: failedQuery }), {
      errors: [buildFailedQuery()],
    });

    redactErrorInPlace(error);

    expectNoSecret(error);
    expect(error.cause).toBe(failedQuery);
    expect(failedQuery.cause).toBe(cause);
    expect(inspect(error)).toMatch(STACK_LINE_PATTERN);
    expect(inspect(error)).toMatch(/refused by a check[\s\S]+code: '23514'/u);
  });

  it('ends on causes that are circular', () => {
    const error = buildFailedQuery();
    error.cause = error;

    redactErrorInPlace(error);

    expectNoSecret(error);
  });
});

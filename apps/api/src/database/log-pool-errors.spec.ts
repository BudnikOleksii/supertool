import { Logger, PinoLogger } from 'nestjs-pino';
import { Client, DatabaseError, Pool } from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildLoggerOptions } from '../app/logger-options';
import { logPoolErrors } from './log-pool-errors';

const ERROR_MESSAGE = 'terminating connection due to administrator command';
const ADMIN_SHUTDOWN_CODE = '57P01';
const ERROR_RESPONSE_LENGTH = 116;
const ERROR_LEVEL = 50;
const LINE_KEY_LIST = ['level', 'time', 'pid', 'hostname', 'context', 'err', 'pool', 'msg'];
const REQUEST_BINDINGS = {
  req: { id: 1, url: '/api/v1/health' },
  requestField: 'request-field-value',
};
const CLIENT_PROCESS_ID = 707_155_713;
const CLIENT_SECRET_KEY = 918_273_645;

interface LogLine {
  level: number;
  context: string;
  msg: string;
  pool: string;
  err: { type: string; message: string; stack: string; code?: string; client?: unknown };
}

const rawLineList: string[] = [];
const stream = {
  write: (line: string) => {
    rawLineList.push(line);
  },
};
const pinoLogger = new PinoLogger({
  pinoHttp: [buildLoggerOptions({ NODE_ENV: 'production' }), stream],
});
const logger = new Logger(pinoLogger, {});

const buildPoolErrorWithClient = (): { error: DatabaseError; client: Client } => {
  const client = Object.assign(new Client(), {
    processID: CLIENT_PROCESS_ID,
    secretKey: CLIENT_SECRET_KEY,
  });
  const error = Object.assign(new DatabaseError(ERROR_MESSAGE, ERROR_RESPONSE_LENGTH, 'error'), {
    code: ADMIN_SHUTDOWN_CODE,
    client,
  });

  return { error, client };
};

const getOnlyRawLine = (): string => {
  expect(rawLineList).toHaveLength(1);

  return rawLineList[0] ?? '';
};

const getOnlyLine = (): LogLine => JSON.parse(getOnlyRawLine()) as LogLine;

describe('logPoolErrors', () => {
  beforeEach(() => {
    rawLineList.length = 0;
  });

  it('logs an error of the pool once, with the name of the pool', () => {
    const loggerDouble = { error: vi.fn() };
    const pool = new Pool();
    const error = new Error(ERROR_MESSAGE);
    logPoolErrors(pool, 'main', loggerDouble as unknown as Logger);

    pool.emit('error', error);

    expect(loggerDouble.error.mock.calls).toEqual([
      [{ err: error, pool: 'main' }, 'PostgreSQL pool error'],
    ]);
    expect(loggerDouble.error.mock.calls[0]?.[0].err).toBe(error);
  });

  it('writes neither the attached client nor its fields', () => {
    const pool = new Pool();
    const { error } = buildPoolErrorWithClient();
    logPoolErrors(pool, 'main', logger);

    pool.emit('error', error);

    expect(getOnlyLine().err).not.toHaveProperty('client');
    expect(getOnlyRawLine()).not.toContain(String(CLIENT_PROCESS_ID));
    expect(getOnlyRawLine()).not.toContain(String(CLIENT_SECRET_KEY));
  });

  it('writes the rest of an error with an attached client', () => {
    const pool = new Pool();
    const { error } = buildPoolErrorWithClient();
    logPoolErrors(pool, 'auth', logger);

    pool.emit('error', error);

    expect(getOnlyLine()).toMatchObject({
      level: ERROR_LEVEL,
      context: 'PostgreSQL pool error',
      pool: 'auth',
      err: {
        type: 'DatabaseError',
        message: ERROR_MESSAGE,
        stack: error.stack,
        code: ADMIN_SHUTDOWN_CODE,
      },
    });
  });

  it('leaves the error object and its client to the other listeners', () => {
    const pool = new Pool();
    const { error, client } = buildPoolErrorWithClient();
    const secondListener = vi.fn();
    logPoolErrors(pool, 'main', logger);
    pool.on('error', secondListener);

    pool.emit('error', error);

    expect(secondListener).toHaveBeenCalledOnce();
    expect(secondListener.mock.calls[0]?.[0]).toBe(error);
    expect(Reflect.get(error, 'client')).toBe(client);
  });

  it('writes an error without a client and without a code', () => {
    const pool = new Pool();
    const error = new Error(ERROR_MESSAGE);
    logPoolErrors(pool, 'main', logger);

    pool.emit('error', error);

    const line = getOnlyLine();
    expect(line).toMatchObject({
      level: ERROR_LEVEL,
      pool: 'main',
      err: { type: 'Error', message: ERROR_MESSAGE, stack: error.stack },
    });
    expect(line.err).not.toHaveProperty('code');
  });

  it('keeps the process alive when a client in use loses its connection, and writes no line', () => {
    const pool = new Pool();
    const client = new Client();
    logPoolErrors(pool, 'main', logger);

    pool.emit('connect', client);

    expect(client.emit('error', new Error(ERROR_MESSAGE))).toBe(true);
    expect(client.emit('error', new Error(ERROR_MESSAGE))).toBe(true);
    expect(rawLineList).toEqual([]);
  });

  it.each(['main', 'auth'] as const)(
    'writes no field of the request that is active when the %s pool reports an error',
    (poolName) => {
      const pool = new Pool();
      const { error } = buildPoolErrorWithClient();
      logPoolErrors(pool, poolName, logger);

      pinoLogger.runInContext(
        () => {
          pool.emit('error', error);
        },
        { bindings: REQUEST_BINDINGS },
      );

      const line = getOnlyLine();
      expect(new Set(Object.keys(line))).toEqual(new Set(LINE_KEY_LIST));
      expect(line).toMatchObject({ pool: poolName, msg: ERROR_MESSAGE });
    },
  );
});

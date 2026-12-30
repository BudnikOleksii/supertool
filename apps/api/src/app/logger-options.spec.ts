import type { RequestListener, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DestinationStream, Logger } from 'pino';
import type { Options } from 'pino-http';

import { InternalServerErrorException } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { DatabaseError } from 'pg';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { describe, expect, it, vi } from 'vitest';

import type { Env } from './env.schema';

import { buildLoggerOptions } from './logger-options';

const REQUEST_COOKIE_VALUE = 'request-cookie-value';
const AUTHORIZATION_VALUE = 'authorization-value';
const FIRST_COOKIE_VALUE = 'first-response-cookie-value';
const SECOND_COOKIE_VALUE = 'second-response-cookie-value';
const SECRET_LIST = [
  REQUEST_COOKIE_VALUE,
  AUTHORIZATION_VALUE,
  FIRST_COOKIE_VALUE,
  SECOND_COOKIE_VALUE,
];
const HANDLER_MESSAGE = 'written by the handler';
const REDACTED_TEXT = '[Redacted]';

const NODE_ENV_CASE_LIST: { nodeEnv: Env['NODE_ENV']; level: string }[] = [
  { nodeEnv: 'development', level: 'debug' },
  { nodeEnv: 'test', level: 'debug' },
  { nodeEnv: 'production', level: 'info' },
];

const SET_COOKIE_CASE_LIST = [
  { description: 'one cookie', setCookie: `first=${FIRST_COOKIE_VALUE}; HttpOnly` },
  {
    description: 'several cookies',
    setCookie: [`first=${FIRST_COOKIE_VALUE}; HttpOnly`, `second=${SECOND_COOKIE_VALUE}; HttpOnly`],
  },
];

const FAILED_QUERY_VALUE = 'distinctive note';
const FAILED_QUERY_TEXT = 'Failed query: select $1\nparams: [Redacted]';
const ERROR_LENGTH = 100;
const SEARCH_VALUE = 'distinctive-search';
const SEARCH_URL = `/list?search=${SEARCH_VALUE}&page=1&%73earch=${SEARCH_VALUE}`;
const LOGGED_SEARCH_URL = `/list?search=${REDACTED_TEXT}&page=1&%73earch=${REDACTED_TEXT}`;

interface LogLine {
  msg: string;
  req: { headers: Record<string, string> };
  res?: { headers: Record<string, unknown> };
}

const startServer = async (handler: RequestListener): Promise<Server> => {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  return server;
};

const sendRequestWithSecrets = async (server: Server): Promise<void> => {
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('expected a TCP address');
  }
  await fetch(`http://127.0.0.1:${address.port}/`, {
    headers: {
      Cookie: `session=${REQUEST_COOKIE_VALUE}`,
      Authorization: `Bearer ${AUTHORIZATION_VALUE}`,
    },
  });
};

const getLogLineListOfRequest = async (
  nodeEnv: Env['NODE_ENV'],
  setCookie: string | string[],
): Promise<LogLine[]> => {
  const lineList: string[] = [];
  const httpLogger = pinoHttp(buildLoggerOptions({ NODE_ENV: nodeEnv }), {
    write: (line: string) => {
      lineList.push(line);
    },
  });
  const server = await startServer((request, response) => {
    httpLogger(request, response);
    request.log.info(HANDLER_MESSAGE);
    response.setHeader('set-cookie', setCookie);
    response.end();
  });

  try {
    await sendRequestWithSecrets(server);
    await vi.waitUntil(() => lineList.some((line) => line.includes('"responseTime"')));
  } finally {
    server.closeAllConnections();
    server.close();
  }

  return lineList.map((line) => JSON.parse(line) as LogLine);
};

describe('buildLoggerOptions', () => {
  it.each(NODE_ENV_CASE_LIST)('logs from the level $level in $nodeEnv', ({ nodeEnv, level }) => {
    expect(buildLoggerOptions({ NODE_ENV: nodeEnv }).level).toBe(level);
  });

  describe.each(NODE_ENV_CASE_LIST)('in $nodeEnv', ({ nodeEnv }) => {
    it.each(SET_COOKIE_CASE_LIST)(
      'writes no secret header value when the response sets $description',
      async ({ setCookie }) => {
        const lineList = await getLogLineListOfRequest(nodeEnv, setCookie);

        const output = JSON.stringify(lineList);
        expect(SECRET_LIST.filter((secret) => output.includes(secret))).toEqual([]);
        const [handlerLine, requestLine] = lineList;
        expect(handlerLine?.msg).toBe(HANDLER_MESSAGE);
        expect(handlerLine?.req.headers).toMatchObject({
          cookie: REDACTED_TEXT,
          authorization: REDACTED_TEXT,
        });
        expect(requestLine?.res?.headers['set-cookie']).toBe(REDACTED_TEXT);
      },
    );
  });
});

const buildFailedQuery = (): DrizzleQueryError =>
  new DrizzleQueryError(
    'select $1',
    [FAILED_QUERY_VALUE],
    Object.assign(
      new DatabaseError(`invalid input: "${FAILED_QUERY_VALUE}"`, ERROR_LENGTH, 'error'),
      { code: '22P02', detail: FAILED_QUERY_VALUE },
    ),
  );

const LOGGER_CASE_LIST = [
  {
    name: 'pino',
    createLogger: (options: Options, stream: DestinationStream) => pino(options, stream),
  },
  {
    name: 'pino-http',
    createLogger: (options: Options, stream: DestinationStream) => pinoHttp(options, stream).logger,
  },
];

type CreateLogger = (typeof LOGGER_CASE_LIST)[number]['createLogger'];

const buildLineWriter =
  (createLogger: CreateLogger) => (write: (logger: Pick<Logger, 'error' | 'info'>) => void) => {
    const lineList: string[] = [];
    write(
      createLogger(buildLoggerOptions({ NODE_ENV: 'test' }), {
        write: (line: string) => {
          lineList.push(line);
        },
      }),
    );
    expect(lineList).toHaveLength(1);
    expect(lineList[0]).not.toContain(FAILED_QUERY_VALUE);
    expect(lineList[0]).not.toContain(SEARCH_VALUE);

    return JSON.parse(lineList[0] ?? '') as Record<string, unknown>;
  };

describe.each(LOGGER_CASE_LIST)('a line of $name with these options', ({ createLogger }) => {
  const writeLine = buildLineWriter(createLogger);

  it.each([
    ['the error', [buildFailedQuery()]],
    ['the error and an undefined text', [buildFailedQuery(), undefined]],
    ['err', [{ err: buildFailedQuery() }]],
    ['err and an undefined text', [{ err: buildFailedQuery() }, undefined]],
  ])('holds no value when the call has only %s', (_name, argumentList) => {
    const line = writeLine((logger) => {
      logger.error(...(argumentList as [object]));
    });

    expect(line).toMatchObject({
      msg: FAILED_QUERY_TEXT,
      err: {
        type: 'DrizzleQueryError',
        query: 'select $1',
        databaseError: { code: '22P02' },
        stack: expect.stringContaining('logger-options.spec.ts'),
      },
    });
  });

  it.each([
    ['the error', (error: Error) => error],
    ['err', (error: Error) => ({ err: error })],
  ])('holds no value of a data exception when the call has only %s', (_name, buildSubject) => {
    const cause = buildFailedQuery().cause ?? new Error('no cause');

    expect(writeLine((logger) => logger.error(buildSubject(cause)))['msg']).toBe(
      `invalid input: ${REDACTED_TEXT}`,
    );
  });

  it('describes an error that has an error as its field raw', () => {
    const error = Object.assign(new Error('outer'), { raw: new Error('inner') });

    expect(writeLine((logger) => logger.error(error))).toMatchObject({ err: { message: 'outer' } });
  });

  it('keeps the text of the call, given as an argument or as msg', () => {
    expect(writeLine((logger) => logger.error({ err: buildFailedQuery() }, 'own'))['msg']).toBe(
      'own',
    );
    expect(writeLine((logger) => logger.error({ err: buildFailedQuery(), msg: 'own' }))).toEqual(
      expect.objectContaining({ msg: 'own', err: expect.any(Object) }),
    );
  });

  it('cuts the values out of a text and of an interpolated value', () => {
    const { message } = buildFailedQuery();

    expect(writeLine((logger) => logger.error(message))['msg']).toBe(FAILED_QUERY_TEXT);
    expect(writeLine((logger) => logger.error('import: %s', message))['msg']).toBe(
      `import: ${FAILED_QUERY_TEXT}`,
    );
    expect(writeLine((logger) => logger.error({ err: message }, 'own'))['err']).toBe(
      FAILED_QUERY_TEXT,
    );
  });

  it('keeps the line of another error', () => {
    const error = Object.assign(new Error('refused'), { status: 1 });

    expect(writeLine((logger) => logger.error(error))).toMatchObject({
      msg: 'refused',
      err: { type: 'Error', message: 'refused', stack: error.stack, status: 1 },
    });
  });

  it('holds no value of a failed query that an HttpException has as its cause', () => {
    const error = new InternalServerErrorException('failed', { cause: buildFailedQuery() });

    expect(writeLine((logger) => logger.error({ err: error }, 'own'))).toMatchObject({
      err: {
        type: 'InternalServerErrorException',
        options: { cause: { query: 'select $1' } },
        databaseError: { code: '22P02' },
      },
    });
  });

  it('holds no search text of a url, and accepts a request with only a method and a url', () => {
    expect(writeLine((logger) => logger.info({ url: SEARCH_URL }, 'own'))['url']).toBe(
      LOGGED_SEARCH_URL,
    );
    const { req } = writeLine((logger) =>
      logger.info({ req: { method: 'GET', url: SEARCH_URL } }, 'own'),
    );
    expect(req).toEqual({ method: 'GET', url: LOGGED_SEARCH_URL });
  });
});

describe.each(LOGGER_CASE_LIST)('a line of $name about no error', ({ createLogger }) => {
  const writeLine = buildLineWriter(createLogger);

  it.each([null, undefined])('writes a line for a call with only %s', (subject) => {
    const line = writeLine((logger) => logger.error(subject));

    expect(line).toMatchObject({ level: 50 });
    expect(line).not.toHaveProperty('err');
  });

  it('writes an err that is no error as it is, with and without a text', () => {
    const errorFields = { raw: 'inner', status: 1 };

    expect(writeLine((logger) => logger.error({ err: 'refused' }))['err']).toBe('refused');
    expect(writeLine((logger) => logger.error({ err: errorFields }, 'own'))['err']).toEqual(
      errorFields,
    );
  });

  it('writes null and a msg that is no text as they are, also in a field of an error', () => {
    expect(writeLine((logger) => logger.error({ err: null }, 'own'))).toMatchObject({
      msg: 'own',
      err: null,
    });
    expect(writeLine((logger) => logger.error({ err: null }))).toMatchObject({ err: null });
    expect(writeLine((logger) => logger.info({ url: null }, 'own'))['url']).toBeNull();
    expect(writeLine((logger) => logger.info({ msg: 1 }))['msg']).toBe(1);
    const error = Object.assign(new Error('refused'), { reason: null });
    expect(writeLine((logger) => logger.error(error))).toMatchObject({ err: { reason: null } });
  });
});

describe('a request that is no request object', () => {
  it.each([
    [null],
    ['GET /list'],
    [{ method: 'GET', query: null, headers: null }],
    [{ method: 'GET', query: 'page=1', headers: 'none' }],
  ])('is written as it is: %j', (req) => {
    const lineList: string[] = [];
    const logger = pino(buildLoggerOptions({ NODE_ENV: 'test' }), {
      write: (line: string) => {
        lineList.push(line);
      },
    });

    logger.info({ req }, 'own');

    expect(JSON.parse(lineList.join(''))).toMatchObject({ msg: 'own', req });
  });
});

const startSearchServer = async (lineList: string[], handledList: unknown[]): Promise<Server> => {
  const httpLogger = pinoHttp(buildLoggerOptions({ NODE_ENV: 'test' }), {
    write: (line: string) => {
      lineList.push(line);
    },
  });

  return startServer((request, response) => {
    const query = { search: SEARCH_VALUE, 'search[]': [SEARCH_VALUE], page: '1' };
    Object.assign(request, { query });
    httpLogger(request, response);
    handledList.push(query.search, request.url, request.headers.referer);
    response.end();
  });
};

const sendSearchRequest = async (referer: string) => {
  const lineList: string[] = [];
  const handledList: unknown[] = [];
  const server = await startSearchServer(lineList, handledList);
  const { port } = server.address() as AddressInfo;

  try {
    await fetch(`http://127.0.0.1:${port}${SEARCH_URL}`, { headers: { Referer: referer } });
    await vi.waitUntil(() => lineList.length > 0);
  } finally {
    server.closeAllConnections();
    server.close();
  }

  return { output: lineList.join(''), handledList };
};

describe('the search text of a request', () => {
  it('is in no line, and the handler still reads it', async () => {
    const referer = `http://app.example${SEARCH_URL}`;

    const { output, handledList } = await sendSearchRequest(referer);

    expect(handledList).toEqual([SEARCH_VALUE, SEARCH_URL, referer]);
    expect(output).not.toContain(SEARCH_VALUE);
    expect(JSON.parse(output)).toMatchObject({
      req: {
        url: LOGGED_SEARCH_URL,
        query: { search: REDACTED_TEXT, 'search[]': REDACTED_TEXT, page: '1' },
        headers: { referer: `http://app.example${LOGGED_SEARCH_URL}` },
      },
    });
  });
});

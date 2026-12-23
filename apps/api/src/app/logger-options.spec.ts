import type { RequestListener, Server } from 'node:http';

import { once } from 'node:events';
import { createServer } from 'node:http';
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

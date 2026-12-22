import type { IncomingHttpHeaders, ServerResponse } from 'node:http';

import { once } from 'node:events';
import { createServer } from 'node:http';
import { buffer } from 'node:stream/consumers';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

const LOOPBACK_HOST = '127.0.0.1';
const RANDOM_PORT = 0;
const LAST_INDEX = -1;

export interface ReceivedRequest {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

export type Respond = (response: ServerResponse) => void;

export interface TestServer {
  origin: string;
  requestList: ReceivedRequest[];
  getLastRequest: () => ReceivedRequest;
  respondWith: (respond: Respond) => void;
  close: () => Promise<void>;
}

export const respondJson =
  (body: unknown, statusCode: number = HTTP_STATUS_CODE.Ok): Respond =>
  (response) => {
    response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body));
  };

export const respondText =
  (body: string, statusCode: number): Respond =>
  (response) => {
    response.writeHead(statusCode, { 'Content-Type': 'text/html' });
    response.end(body);
  };

export const startTestServer = async (): Promise<TestServer> => {
  const requestList: ReceivedRequest[] = [];
  let currentRespond: Respond = respondJson({});

  const server = createServer(async (request, response) => {
    const { method, url, headers } = request;

    requestList.push({ method, url, headers, body: await buffer(request) });
    currentRespond(response);
  });

  server.listen(RANDOM_PORT, LOOPBACK_HOST);
  await once(server, 'listening');

  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('The test server has no port');
  }

  return {
    origin: `http://${LOOPBACK_HOST}:${address.port}`,
    requestList,
    getLastRequest: () => {
      const lastRequest = requestList.at(LAST_INDEX);

      if (lastRequest === undefined) {
        throw new Error('The test server received no request');
      }

      return lastRequest;
    },
    respondWith: (respond) => {
      currentRespond = respond;
    },
    close: async () => {
      server.close();
      server.closeAllConnections();
      await once(server, 'close');
    },
  };
};

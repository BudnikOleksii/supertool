import type { RequestListener, Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { once } from 'node:events';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { createRawHttpClient } from './raw-http-client.js';

const SHORT_TIMEOUT_MS = 200;
const PATH = '/resource';
const TIMEOUT_ERROR = { cause: { name: 'TimeoutError' } };

let server: Server | undefined = undefined;

const startServer = async (listener: RequestListener): Promise<string> => {
  server = createServer(listener);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  return `http://127.0.0.1:${port}`;
};

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

describe('createRawHttpClient', () => {
  it('resolves with the status, the headers and the raw body', async () => {
    const baseUrl = await startServer((req, res) => {
      res.writeHead(HTTP_STATUS_CODE.Ok, { 'X-Echo': String(req.headers['x-input']) });
      res.write(`${req.url} `);
      res.end('done');
    });
    const { rawGet } = createRawHttpClient(() => baseUrl, SHORT_TIMEOUT_MS);

    const actual = await rawGet(PATH, { 'X-Input': 'value' });

    expect(actual.statusCode).toBe(HTTP_STATUS_CODE.Ok);
    expect(actual.headers['x-echo']).toBe('value');
    expect(actual.body.toString('utf8')).toBe(`${PATH} done`);
  });

  it('rejects when the server never answers', async () => {
    const baseUrl = await startServer(() => undefined);
    const { rawGet } = createRawHttpClient(() => baseUrl, SHORT_TIMEOUT_MS);

    await expect(rawGet(PATH, {})).rejects.toMatchObject(TIMEOUT_ERROR);
  });

  it('rejects when the server stalls after the first chunk', async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(HTTP_STATUS_CODE.Ok);
      res.write('first chunk');
    });
    const { rawGet } = createRawHttpClient(() => baseUrl, SHORT_TIMEOUT_MS);

    await expect(rawGet(PATH, {})).rejects.toMatchObject(TIMEOUT_ERROR);
  });

  it('rejects when the server drops the connection after the first chunk', async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(HTTP_STATUS_CODE.Ok);
      res.write('first chunk', () => res.destroy());
    });
    const { rawGet } = createRawHttpClient(() => baseUrl, SHORT_TIMEOUT_MS);

    await expect(rawGet(PATH, {})).rejects.toMatchObject({ code: 'ECONNRESET' });
  });
});

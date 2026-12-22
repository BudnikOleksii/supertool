import type { IncomingHttpHeaders } from 'node:http';

import { request } from 'node:http';

const DEFAULT_TIMEOUT_MS = 4000;

interface RawResponse {
  statusCode: number;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

interface RawHttpClient {
  rawGet: (path: string, headers: Record<string, string>) => Promise<RawResponse>;
}

export const createRawHttpClient = (
  getBaseUrl: () => string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): RawHttpClient => ({
  rawGet: (path, headers) =>
    new Promise((resolve, reject) => {
      const signal = AbortSignal.timeout(timeoutMs);
      const req = request(`${getBaseUrl()}${path}`, { method: 'GET', headers, signal }, (res) => {
        const chunkList: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunkList.push(chunk));
        res.on('error', reject);
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunkList),
          });
        });
      });
      req.on('error', reject);
      req.end();
    }),
});

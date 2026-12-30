import { AsyncLocalStorage } from 'node:async_hooks';

const QUERY_START = '?';

export interface AuthRequest {
  method: string;
  path: string;
}

interface IncomingRequest {
  method?: string | undefined;
  originalUrl?: string | undefined;
}

const authRequestStorage = new AsyncLocalStorage<AuthRequest>();

export const getAuthRequest = (): AuthRequest | undefined => authRequestStorage.getStore();

export const runWithAuthRequest = <Result>(
  { method = '', originalUrl = '' }: IncomingRequest,
  run: () => Result,
): Result => {
  const [path = ''] = originalUrl.split(QUERY_START);

  return authRequestStorage.run({ method, path }, run);
};

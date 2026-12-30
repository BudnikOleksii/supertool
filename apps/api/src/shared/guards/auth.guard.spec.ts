import type { ExecutionContext } from '@nestjs/common';

import { UnauthorizedException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { auth } from '../../auth/auth';
import { getAuthRequest } from '../../auth/auth-request-context';
import { AuthGuard } from './auth.guard';

interface MutableRequest {
  headers: Record<string, string>;
  method?: string;
  originalUrl?: string;
  session?: unknown;
}

const createContext = (request: MutableRequest): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('AuthGuard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws Unauthorized when there is no session', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    const guard = new AuthGuard();
    const request: MutableRequest = { headers: {} };

    await expect(guard.canActivate(createContext(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('allows the request and attaches the session when one is present', async () => {
    const mockSession = { session: { id: 'session-id' }, user: { id: 'user-id', role: 'user' } };
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(mockSession as never);
    const guard = new AuthGuard();
    const request: MutableRequest = { headers: { cookie: 'better-auth.session_token=token' } };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request.session).toEqual(mockSession);
  });

  it('reads the session in a context with the method and the path, and leaves it after', async () => {
    const requestList: unknown[] = [];
    vi.spyOn(auth.api, 'getSession').mockImplementation((async () => {
      requestList.push(getAuthRequest());

      return { session: {}, user: {} };
    }) as never);
    const request: MutableRequest = {
      headers: {},
      method: 'GET',
      originalUrl: '/api/v1/transactions?search=secret&token=secret',
    };

    await new AuthGuard().canActivate(createContext(request));

    expect(requestList).toEqual([{ method: 'GET', path: '/api/v1/transactions' }]);
    expect(getAuthRequest()).toBeUndefined();
  });
});

import { afterAll, describe, expect, expectTypeOf, it } from 'vitest';

import type { HealthResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { createClient, createConfig } from './generated/client';
import { HealthApiService } from './generated/sdk.gen';
import { respondJson, startTestServer } from './testing/start-test-server';

const server = await startTestServer();
const client = createClient(createConfig({ baseUrl: server.origin }));

describe('generated client', () => {
  afterAll(async () => {
    await server.close();
  });

  it('returns the body of a 200 as typed data', async () => {
    server.respondWith(respondJson({ status: 'ok', database: 'up' }));

    const { data, error, response } = await HealthApiService.healthCheck({ client });

    expectTypeOf(data).toEqualTypeOf<HealthResponseDto | undefined>();
    expectTypeOf(data?.status).toEqualTypeOf<'ok' | 'degraded' | undefined>();
    expectTypeOf(data?.database).toEqualTypeOf<'up' | 'down' | undefined>();
    expect(server.getLastRequest()).toMatchObject({ method: 'GET', url: '/api/v1/health' });
    expect(response?.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(data).toEqual({ status: 'ok', database: 'up' });
    expect(error).toBeUndefined();
  });

  it('returns the body of a 503 as a typed error', async () => {
    server.respondWith(
      respondJson({ status: 'degraded', database: 'down' }, HTTP_STATUS_CODE.ServiceUnavailable),
    );

    const { data, error, response } = await HealthApiService.healthCheck({ client });

    expectTypeOf(error).toEqualTypeOf<HealthResponseDto | undefined>();
    expectTypeOf(error?.status).toEqualTypeOf<'ok' | 'degraded' | undefined>();
    expectTypeOf(error?.database).toEqualTypeOf<'up' | 'down' | undefined>();
    expect(response?.status).toBe(HTTP_STATUS_CODE.ServiceUnavailable);
    expect(error).toEqual({ status: 'degraded', database: 'down' });
    expect(data).toBeUndefined();
  });
});

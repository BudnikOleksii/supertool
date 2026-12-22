import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import { createClient, createConfig } from '@supertool/shared/generated/client/index';
import { HealthApiService } from '@supertool/shared/generated/sdk.gen';
import type { HealthResponseDto } from '@supertool/shared/generated/types.gen';

import { AppModule } from '../../app/app.module';
import { configureAppRouting } from '../../app/configure-app-routing';
import { buildOpenApiDocument } from '../../app/openapi';
import { HealthRepository } from './health.repository';

const HEALTH_RESPONSE_CONTENT = {
  'application/json': { schema: { $ref: '#/components/schemas/HealthResponseDto' } },
};

const ping = vi.fn();

let app: INestApplication | undefined = undefined;
let openApiDocument: OpenAPIObject | undefined = undefined;
let baseUrl = '';

const fetchHealthReport = async () => {
  const client = createClient(createConfig({ baseUrl }));
  return HealthApiService.healthCheck({ client });
};

describe('health endpoint through the generated client', () => {
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HealthRepository)
      .useValue({ ping })
      .compile();
    app = moduleRef.createNestApplication();
    configureAppRouting(app);
    await app.listen(0);
    baseUrl = await app.getUrl();
    openApiDocument = buildOpenApiDocument(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns the typed ok report as data when the database is reachable', async () => {
    ping.mockResolvedValue(undefined);

    const { data, error, response } = await fetchHealthReport();

    expectTypeOf(data).toEqualTypeOf<HealthResponseDto | undefined>();
    expectTypeOf(data?.status).toEqualTypeOf<'ok' | 'degraded' | undefined>();
    expectTypeOf(data?.database).toEqualTypeOf<'up' | 'down' | undefined>();
    expect(response?.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(data).toEqual({ status: 'ok', database: 'up' });
    expect(error).toBeUndefined();
  });

  it('returns the typed degraded report as error without the database error', async () => {
    ping.mockRejectedValue(
      new Error('connect ECONNREFUSED db.internal:5432 for user "supertool_admin"'),
    );

    const { data, error, response } = await fetchHealthReport();

    expectTypeOf(error).toEqualTypeOf<HealthResponseDto | undefined>();
    expectTypeOf(error?.status).toEqualTypeOf<'ok' | 'degraded' | undefined>();
    expectTypeOf(error?.database).toEqualTypeOf<'up' | 'down' | undefined>();
    expect(response?.status).toBe(HTTP_STATUS_CODE.ServiceUnavailable);
    expect(error).toEqual({ status: 'degraded', database: 'down' });
    expect(data).toBeUndefined();
  });

  it('documents the 200 and the 503 answer with the same schema', () => {
    const responses = openApiDocument?.paths['/api/v1/health']?.get?.responses;

    expect(responses?.[HTTP_STATUS_CODE.Ok]).toMatchObject({ content: HEALTH_RESPONSE_CONTENT });
    expect(responses?.[HTTP_STATUS_CODE.ServiceUnavailable]).toMatchObject({
      content: HEALTH_RESPONSE_CONTENT,
    });
  });
});

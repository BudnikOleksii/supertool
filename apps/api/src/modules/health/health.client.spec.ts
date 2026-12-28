import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { AppModule } from '../../app/app.module';
import { configureAppRouting } from '../../app/configure-app-routing';
import { buildOpenApiDocument } from '../../app/openapi';
import { DueTransactionsService } from '../recurring-transactions/due-transactions.service';
import { HealthRepository } from './health.repository';

const HEALTH_RESPONSE_CONTENT = {
  'application/json': { schema: { $ref: '#/components/schemas/HealthResponseDto' } },
};

const ping = vi.fn();

let app: INestApplication | undefined = undefined;
let openApiDocument: OpenAPIObject | undefined = undefined;
let baseUrl = '';

const fetchHealthReport = async () => {
  const response = await fetch(`${baseUrl}/api/v1/health`);

  return { status: response.status, report: await response.json() };
};

describe('health endpoint over HTTP', () => {
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HealthRepository)
      .useValue({ ping })
      .overrideProvider(DueTransactionsService)
      .useValue({ createDueTransactions: vi.fn() })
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

  it('answers 200 with the ok report when the database is reachable', async () => {
    ping.mockResolvedValue(undefined);

    await expect(fetchHealthReport()).resolves.toEqual({
      status: HTTP_STATUS_CODE.Ok,
      report: { status: 'ok', database: 'up' },
    });
  });

  it('answers 503 with the degraded report and without the database error', async () => {
    ping.mockRejectedValue(
      new Error('connect ECONNREFUSED db.internal:5432 for user "supertool_admin"'),
    );

    await expect(fetchHealthReport()).resolves.toEqual({
      status: HTTP_STATUS_CODE.ServiceUnavailable,
      report: { status: 'degraded', database: 'down' },
    });
  });

  it('documents the 200 and the 503 answer with the same schema', () => {
    const responses = openApiDocument?.paths['/api/v1/health']?.get?.responses;

    expect(responses?.[HTTP_STATUS_CODE.Ok]).toMatchObject({ content: HEALTH_RESPONSE_CONTENT });
    expect(responses?.[HTTP_STATUS_CODE.ServiceUnavailable]).toMatchObject({
      content: HEALTH_RESPONSE_CONTENT,
    });
  });
});

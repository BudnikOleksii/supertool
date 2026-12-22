import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { HealthResponseDto } from './dtos/health-response.dto';

import { HealthController } from './health.controller';
import { HealthService } from './health.service';

const checkWithReport = async (report: HealthResponseDto) => {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: HealthService, useValue: { check: vi.fn().mockResolvedValue(report) } }],
  }).compile();
  const response = { status: vi.fn() };
  const result = await moduleRef.get(HealthController).check(response);

  return { response, result };
};

describe('HealthController', () => {
  it('returns the ok report and leaves the status alone when the database is up', async () => {
    const { response, result } = await checkWithReport({ status: 'ok', database: 'up' });

    expect(result).toEqual({ status: 'ok', database: 'up' });
    expect(response.status).not.toHaveBeenCalled();
  });

  it('returns the degraded report with status 503 when the database is down', async () => {
    const { response, result } = await checkWithReport({ status: 'degraded', database: 'down' });

    expect(result).toEqual({ status: 'degraded', database: 'down' });
    expect(response.status).toHaveBeenCalledExactlyOnceWith(HTTP_STATUS_CODE.ServiceUnavailable);
  });
});

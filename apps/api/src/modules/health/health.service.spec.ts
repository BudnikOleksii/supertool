import type { Logger } from 'nestjs-pino';

import { describe, expect, it, vi } from 'vitest';

import type { HealthRepository } from './health.repository';

import { HealthService } from './health.service';

const setup = (ping: HealthRepository['ping']) => {
  const logger = { error: vi.fn() };
  const service = new HealthService(
    { ping } as unknown as HealthRepository,
    logger as unknown as Logger,
  );

  return { logger, service };
};

describe('HealthService', () => {
  it('reports ok/up and logs nothing when the database ping succeeds', async () => {
    const { logger, service } = setup(vi.fn().mockResolvedValue(undefined));

    await expect(service.check()).resolves.toEqual({ status: 'ok', database: 'up' });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('reports degraded/down and logs the cause when the database ping fails', async () => {
    const error = new Error('connection refused');
    const { logger, service } = setup(vi.fn().mockRejectedValue(error));

    await expect(service.check()).resolves.toEqual({ status: 'degraded', database: 'down' });
    expect(logger.error.mock.calls).toEqual([[{ err: error }, 'Database ping failed']]);
    expect(logger.error.mock.calls[0]?.[0].err).toBe(error);
  });
});

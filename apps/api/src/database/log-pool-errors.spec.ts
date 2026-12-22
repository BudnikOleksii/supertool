import type { Logger } from 'nestjs-pino';

import { Pool } from 'pg';
import { describe, expect, it, vi } from 'vitest';

import { logPoolErrors } from './log-pool-errors';

describe('logPoolErrors', () => {
  it('logs an error of the pool once, with the name of the pool', () => {
    const logger = { error: vi.fn() };
    const pool = new Pool();
    const error = new Error('terminating connection due to administrator command');
    logPoolErrors(pool, 'main', logger as unknown as Logger);

    pool.emit('error', error);

    expect(logger.error.mock.calls).toEqual([
      [{ err: error, pool: 'main' }, 'PostgreSQL pool error'],
    ]);
    expect(logger.error.mock.calls[0]?.[0].err).toBe(error);
  });
});

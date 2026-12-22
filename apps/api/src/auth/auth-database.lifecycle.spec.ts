import type { Logger } from 'nestjs-pino';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { authDatabasePool } from './auth';
import { AuthDatabaseLifecycle } from './auth-database.lifecycle';

describe('AuthDatabaseLifecycle', () => {
  afterEach(() => {
    authDatabasePool.removeAllListeners('error');
  });

  it('logs an error of the better-auth pool once it is initialised', () => {
    const logger = { error: vi.fn() };
    const lifecycle = new AuthDatabaseLifecycle(logger as unknown as Logger);
    const error = new Error('terminating connection due to administrator command');
    lifecycle.onModuleInit();

    expect(() => authDatabasePool.emit('error', error)).not.toThrow();

    expect(logger.error.mock.calls).toEqual([
      [{ err: error, pool: 'auth' }, 'PostgreSQL pool error'],
    ]);
  });
});

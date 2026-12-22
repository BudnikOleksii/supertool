import type { Logger } from 'nestjs-pino';
import type { Pool } from 'pg';

export type PoolName = 'main' | 'auth';

export const logPoolErrors = (pool: Pool, name: PoolName, logger: Logger): void => {
  pool.on('error', (err) => {
    logger.error({ err, pool: name }, 'PostgreSQL pool error');
  });
};

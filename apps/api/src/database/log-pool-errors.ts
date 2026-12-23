import type { Logger } from 'nestjs-pino';
import type { Pool } from 'pg';

export type PoolName = 'main' | 'auth';

const getErrorWithHiddenClient = (err: Error): Error =>
  'client' in err ? Object.create(err, { client: { value: undefined } }) : err;

export const logPoolErrors = (pool: Pool, name: PoolName, logger: Logger): void => {
  pool.on('error', (err) => {
    logger.error({ err: getErrorWithHiddenClient(err), pool: name }, 'PostgreSQL pool error');
  });
};

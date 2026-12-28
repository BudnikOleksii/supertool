import type { Logger } from 'nestjs-pino';
import type { Pool } from 'pg';

import { AsyncResource } from 'node:async_hooks';

export type PoolName = 'main' | 'auth';

const getErrorWithHiddenClient = (err: Error): Error =>
  'client' in err ? Object.create(err, { client: { value: undefined } }) : err;

const ignoreErrorOfClientInUse = (): void => undefined;

export const logPoolErrors = (pool: Pool, name: PoolName, logger: Logger): void => {
  const logPoolError = (err: Error): void => {
    logger.error({ err: getErrorWithHiddenClient(err), pool: name }, 'PostgreSQL pool error');
  };

  pool.on('error', AsyncResource.bind(logPoolError));
  pool.on('connect', (client) => {
    client.on('error', ignoreErrorOfClientInUse);
  });
};

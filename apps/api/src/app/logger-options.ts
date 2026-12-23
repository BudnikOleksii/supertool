import type { Options } from 'pino-http';

import type { Env } from './env.schema';

const SECRET_HEADER_PATH_LIST = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];

export const buildLoggerOptions = (env: Pick<Env, 'NODE_ENV'>): Options => ({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: SECRET_HEADER_PATH_LIST,
});

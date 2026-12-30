import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { Pool } from 'pg';
import { pino } from 'pino';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { parseEnv } from '../app/env.schema';
import { buildLoggerOptions } from '../app/logger-options';
import { createDatabase } from '../database/create-database';
import { generateId } from '../database/generate-id';
import { accounts } from '../database/schemas/accounts';
import { DEFAULT_ROLE, roleEnum } from '../database/schemas/enums';
import { sessions } from '../database/schemas/sessions';
import { users } from '../database/schemas/users';
import { verifications } from '../database/schemas/verifications';
import { createAuthErrorHandler, createAuthLog } from './auth-logger';
import { prepareSignUpNames } from './prepare-sign-up-names';

const schema = { users, sessions, accounts, verifications };

const MIN_PASSWORD_LENGTH = 8;
const GLOBAL_RATE_LIMIT_WINDOW_SECONDS = 10;
const GLOBAL_RATE_LIMIT_MAX = 100;
const AUTH_RATE_LIMIT_WINDOW_SECONDS = 60;
const AUTH_RATE_LIMIT_MAX = 5;

const env = parseEnv();

const logger = pino(buildLoggerOptions(env));

export const authDatabasePool = new Pool({ connectionString: env.DATABASE_URL });

const db = createDatabase(authDatabasePool);

const parseLocaleInput = (value: unknown): LocaleCode | undefined =>
  LOCALE_CODE_LIST.find((localeCode) => localeCode === value);

const trustedOrigins = env.AUTH_TRUSTED_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/v1/auth',
  secret: env.BETTER_AUTH_SECRET,
  logger: { log: createAuthLog(logger) },
  onAPIError: { onError: createAuthErrorHandler(logger) },
  trustedOrigins,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    autoSignIn: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
  },
  user: {
    modelName: 'users',
    additionalFields: {
      role: {
        type: [...roleEnum.enumValues],
        required: false,
        defaultValue: DEFAULT_ROLE,
        input: false,
      },
      firstName: {
        type: 'string',
        required: true,
        input: true,
      },
      lastName: {
        type: 'string',
        required: false,
        input: true,
      },
      locale: {
        type: 'string',
        required: false,
        input: true,
        returned: false,
        transform: { input: parseLocaleInput },
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          if (!context?.request) {
            return;
          }

          const result = prepareSignUpNames({
            firstName: user['firstName'],
            lastName: user['lastName'],
          });

          if (!result.isValid) {
            throw new APIError('BAD_REQUEST', {
              code: ErrorCode.ValidationError,
              message: result.message,
            });
          }

          return { data: result.names };
        },
      },
    },
  },
  session: { modelName: 'sessions' },
  account: { modelName: 'accounts' },
  verification: { modelName: 'verifications' },
  advanced: { database: { generateId } },
  rateLimit: {
    enabled: env.AUTH_RATE_LIMIT_DISABLED !== 'true',
    storage: 'memory',
    window: GLOBAL_RATE_LIMIT_WINDOW_SECONDS,
    max: GLOBAL_RATE_LIMIT_MAX,
    customRules: {
      '/sign-in/email': { window: AUTH_RATE_LIMIT_WINDOW_SECONDS, max: AUTH_RATE_LIMIT_MAX },
      '/sign-up/email': { window: AUTH_RATE_LIMIT_WINDOW_SECONDS, max: AUTH_RATE_LIMIT_MAX },
      '/change-password': { window: AUTH_RATE_LIMIT_WINDOW_SECONDS, max: AUTH_RATE_LIMIT_MAX },
    },
  },
});

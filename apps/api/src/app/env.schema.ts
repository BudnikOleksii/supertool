import { z } from 'zod';

const MIN_PORT = 1;
const MAX_PORT = 65_535;
const DEFAULT_PORT = 3001;
const MIN_OPERATOR_PASSWORD_LENGTH = 8;
const DEFAULT_OPERATOR_EMAIL = 'operator@supertool.local';
const DEFAULT_OPERATOR_NAME = 'Operator';
const DEFAULT_TIME_ZONE = 'Europe/Kyiv';

const RATE_LIMIT_DISABLED_IN_PRODUCTION_MESSAGE =
  'must not be "true" with NODE_ENV=production: the rate limit protects sign-in, sign-up and change-password in production';

const UNKNOWN_TIME_ZONE_MESSAGE =
  'must be the name of an existing time zone, such as "Europe/Kyiv"';

const checkIsTimeZone = (timeZone: string): boolean => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone }) instanceof Intl.DateTimeFormat;
  } catch {
    return false;
  }
};

export const ENV = Symbol('ENV');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(MIN_PORT).max(MAX_PORT).default(DEFAULT_PORT),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(1),
    BETTER_AUTH_URL: z.url(),
    AUTH_TRUSTED_ORIGINS: z.string().min(1),
    AUTH_RATE_LIMIT_DISABLED: z.enum(['true', 'false']).default('false'),
    SEED_OPERATOR_EMAIL: z.email().default(DEFAULT_OPERATOR_EMAIL),
    SEED_OPERATOR_PASSWORD: z.string().min(MIN_OPERATOR_PASSWORD_LENGTH),
    SEED_OPERATOR_NAME: z.string().min(1).default(DEFAULT_OPERATOR_NAME),
    APP_TIME_ZONE: z
      .string()
      .refine(checkIsTimeZone, { message: UNKNOWN_TIME_ZONE_MESSAGE })
      .default(DEFAULT_TIME_ZONE),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.AUTH_RATE_LIMIT_DISABLED === 'false', {
    path: ['AUTH_RATE_LIMIT_DISABLED'],
    message: RATE_LIMIT_DISABLED_IN_PRODUCTION_MESSAGE,
  });

export type Env = z.infer<typeof envSchema>;

export const parseEnv = (source: Record<string, string | undefined> = process.env): Env => {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  return result.data;
};

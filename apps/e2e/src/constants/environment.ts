import { join } from 'node:path';

export const E2E_DATABASE_NAME_SUFFIX = '_e2e';

const {
  E2E_WEB_PORT = '3000',
  E2E_API_PORT = '3001',
  E2E_HEALTH_AND_FOOD_PORT = '3002',
  E2E_POSTGRES_PORT = '5433',
  E2E_BROWSER_PORT = '3200',
} = process.env;

export const WEB_PORT = E2E_WEB_PORT;

export const E2E_DATABASE_URL = `postgres://supertool:supertool@127.0.0.1:${E2E_POSTGRES_PORT}/supertool_e2e`;

export const WEB_URL = `http://localhost:${WEB_PORT}`;

export const HEALTH_AND_FOOD_PORT = E2E_HEALTH_AND_FOOD_PORT;

export const HEALTH_AND_FOOD_URL = `http://localhost:${HEALTH_AND_FOOD_PORT}`;

export const API_URL = `http://localhost:${E2E_API_PORT}`;

export const API_HEALTH_URL = `${API_URL}/api/v1/health`;

export const BROWSER_SERVER_WS_ENDPOINT = `ws://127.0.0.1:${E2E_BROWSER_PORT}/`;

export const OPERATOR = {
  email: 'operator@supertool.local',
  password: 'operator-local-password',
  name: 'Operator',
} as const;

const PACKAGE_ROOT = join(import.meta.dirname, '..', '..');

export const API_PACKAGE_DIR = join(PACKAGE_ROOT, '..', 'api');

export const WEB_PACKAGE_DIR = join(PACKAGE_ROOT, '..', 'money-tracker');

export const HEALTH_AND_FOOD_PACKAGE_DIR = join(PACKAGE_ROOT, '..', 'health-and-food');

export const OPERATOR_STORAGE_STATE_PATH = join(PACKAGE_ROOT, '.auth', 'operator.json');

export const UPLOAD_FILE_DIR = join(PACKAGE_ROOT, 'src', 'files');

export const BROWSER_TIME_ZONE = 'UTC';

export const WEB_ENVIRONMENT = {
  NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1',
  API_URL,
  MONEY_TRACKER_URL: WEB_URL,
  HEALTH_AND_FOOD_URL,
} as const;

export const API_ENVIRONMENT = {
  NODE_ENV: 'development',
  PORT: E2E_API_PORT,
  APP_TIME_ZONE: BROWSER_TIME_ZONE,
  DATABASE_URL: E2E_DATABASE_URL,
  BETTER_AUTH_SECRET: 'supertool-e2e-secret-not-for-production',
  BETTER_AUTH_URL: API_URL,
  AUTH_TRUSTED_ORIGINS: `${WEB_URL},${HEALTH_AND_FOOD_URL}`,
  AUTH_RATE_LIMIT_DISABLED: 'true',
  SEED_OPERATOR_EMAIL: OPERATOR.email,
  SEED_OPERATOR_PASSWORD: OPERATOR.password,
  SEED_OPERATOR_NAME: OPERATOR.name,
} as const;

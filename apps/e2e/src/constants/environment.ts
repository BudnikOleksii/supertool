import { join } from 'node:path';

export const E2E_DATABASE_NAME_SUFFIX = '_e2e';

export const E2E_DATABASE_URL = 'postgres://supertool:supertool@127.0.0.1:5433/supertool_e2e';

export const WEB_URL = 'http://localhost:3000';

export const API_URL = 'http://localhost:3001';

export const API_HEALTH_URL = `${API_URL}/api/v1/health`;

export const BROWSER_SERVER_WS_ENDPOINT = 'ws://127.0.0.1:3200/';

export const OPERATOR = {
  email: 'operator@supertool.local',
  password: 'operator-local-password',
  name: 'Operator',
} as const;

const PACKAGE_ROOT = join(import.meta.dirname, '..', '..');

export const API_PACKAGE_DIR = join(PACKAGE_ROOT, '..', 'api');

export const WEB_PACKAGE_DIR = join(PACKAGE_ROOT, '..', 'money-tracker');

export const OPERATOR_STORAGE_STATE_PATH = join(PACKAGE_ROOT, '.auth', 'operator.json');

export const UPLOAD_FILE_DIR = join(PACKAGE_ROOT, 'src', 'files');

export const API_ENVIRONMENT = {
  NODE_ENV: 'development',
  PORT: '3001',
  DATABASE_URL: E2E_DATABASE_URL,
  BETTER_AUTH_SECRET: 'supertool-e2e-secret-not-for-production',
  BETTER_AUTH_URL: API_URL,
  AUTH_TRUSTED_ORIGINS: WEB_URL,
  AUTH_RATE_LIMIT_DISABLED: 'true',
  SEED_OPERATOR_EMAIL: OPERATOR.email,
  SEED_OPERATOR_PASSWORD: OPERATOR.password,
  SEED_OPERATOR_NAME: OPERATOR.name,
} as const;

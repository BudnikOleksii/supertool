import { describe, expect, it } from 'vitest';

import { checkMayReadEnv } from './process-env.mjs';

describe('checkMayReadEnv', () => {
  it.each([
    'apps/api/src/app/env.schema.ts',
    'apps/api/src/app/env.schema.spec.ts',
    'apps/api/test/helpers/integration-app.ts',
    'apps/api/vitest.setup.ts',
    'apps/api/drizzle.config.ts',
    'apps/money-tracker/src/proxy.ts',
  ])('allows %s', (file) => {
    expect(checkMayReadEnv(file)).toBe(true);
  });

  it.each([
    'apps/api/src/main.ts',
    'apps/api/src/app/logger-options.ts',
    'apps/api/src/auth/auth.ts',
    'apps/api/src/database/seeds/seed-operator.ts',
    'apps/api/src/modules/users/env.schema.ts',
  ])('forbids %s', (file) => {
    expect(checkMayReadEnv(file)).toBe(false);
  });
});

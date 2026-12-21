import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { checkMayReadEnv } from './process-env.mjs';

const check = (file) => checkMayReadEnv(getFrontendLocation(file));

describe('checkMayReadEnv', () => {
  it('allows adapter-env and root-level config files', () => {
    expect(check('packages/adapters/env/src/read-env.ts')).toBe(true);
    expect(check('apps/money-tracker/next.config.ts')).toBe(true);
  });

  it('forbids every other place, other adapters included', () => {
    expect(check('apps/money-tracker/src/env.ts')).toBe(false);
    expect(check('packages/adapters/auth/src/read-env.ts')).toBe(false);
    expect(check('packages/app-shell/src/composition/create-server-ports.ts')).toBe(false);
  });
});

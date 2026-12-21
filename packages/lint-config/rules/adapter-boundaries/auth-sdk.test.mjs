import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import { AUTH_SDK_MODULE_RULE_LIST } from './auth-sdk.mjs';

const check = (file, source) =>
  getModuleProblem({
    source,
    location: getFrontendLocation(file),
    moduleRuleList: AUTH_SDK_MODULE_RULE_LIST,
  });

describe('AUTH_SDK_MODULE_RULE_LIST', () => {
  it('allows every better-auth entry in adapter-auth', () => {
    expect(check('packages/adapters/auth/src/client.ts', 'better-auth/react')).toBeUndefined();
    expect(check('packages/adapters/auth/src/proxy.ts', 'better-auth/cookies')).toBeUndefined();
  });

  it('forbids it everywhere else, the app proxy included', () => {
    expect(check('apps/money-tracker/src/proxy.ts', 'better-auth/cookies')).toContain(
      'adapter-auth',
    );
    expect(check('packages/features/src/auth/ui/X.tsx', 'better-auth')).toContain('adapter-auth');
    expect(check('packages/features/src/auth/ui/X.tsx', '@better-auth/utils')).toContain(
      'adapter-auth',
    );
  });
});

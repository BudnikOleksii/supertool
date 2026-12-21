import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import { COOKIES_MODULE_RULE_LIST } from './cookies.mjs';

const check = (file, source = 'next/headers') =>
  getModuleProblem({
    source,
    location: getFrontendLocation(file),
    moduleRuleList: COOKIES_MODULE_RULE_LIST,
  });

describe('COOKIES_MODULE_RULE_LIST', () => {
  it('allows next/headers in the app-shell composition only', () => {
    expect(check('packages/app-shell/src/composition/create-server-ports.ts')).toBeUndefined();
    expect(check('packages/app-shell/src/server-actions/profile.ts')).toContain('next/headers');
    expect(check('apps/money-tracker/src/actions/fetch-profile.ts')).toContain('next/headers');
  });

  it('leaves the other next modules to next-boundaries/allowed-modules', () => {
    expect(check('packages/features/src/x/ui/X.tsx', 'next/navigation')).toBeUndefined();
  });
});

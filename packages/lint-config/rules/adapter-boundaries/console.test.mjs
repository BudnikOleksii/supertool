import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { checkMayUseConsole } from './console.mjs';

describe('checkMayUseConsole', () => {
  it('allows adapter-error-reporter only', () => {
    expect(
      checkMayUseConsole(getFrontendLocation('packages/adapters/error-reporter/src/x.ts')),
    ).toBe(true);
    expect(checkMayUseConsole(getFrontendLocation('packages/adapters/env/src/x.ts'))).toBe(false);
    expect(checkMayUseConsole(getFrontendLocation('apps/money-tracker/src/app/error.tsx'))).toBe(
      false,
    );
  });

  it('does not reach scripts, which are outside the frontend scope', () => {
    expect(getFrontendLocation('scripts/check-i18n-parity.mjs')).toBeUndefined();
  });
});

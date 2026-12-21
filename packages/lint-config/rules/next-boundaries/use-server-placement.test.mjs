import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { checkMayUseServer } from './use-server-placement.mjs';

describe('checkMayUseServer', () => {
  it("allows 'use server' in app-shell/src/server-actions only", () => {
    expect(
      checkMayUseServer(getFrontendLocation('packages/app-shell/src/server-actions/x.ts')),
    ).toBe(true);
    expect(checkMayUseServer(getFrontendLocation('packages/app-shell/src/composition/x.ts'))).toBe(
      false,
    );
    expect(checkMayUseServer(getFrontendLocation('apps/money-tracker/src/actions/x.ts'))).toBe(
      false,
    );
  });
});

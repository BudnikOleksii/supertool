import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { checkNeedsServerOnly } from './server-only-marker.mjs';

const check = (file) => checkNeedsServerOnly(getFrontendLocation(file));

describe('checkNeedsServerOnly', () => {
  it('requires the marker in api segments and in the server composition root', () => {
    expect(check('packages/features/src/x/api/fetch-x.ts')).toBe(true);
    expect(check('packages/entities/src/x/api/fetch-x.ts')).toBe(true);
    expect(check('packages/app-shell/src/composition/server-ports.ts')).toBe(true);
    expect(check('packages/app-shell/src/composition/server/get-ports.ts')).toBe(true);
    expect(check('packages/app-shell/src/composition/create-server-ports.ts')).toBe(true);
    expect(check('packages/app-shell/src/composition/get-server-ports.ts')).toBe(true);
  });

  it('does not require it in tests, declarations, other segments or the client composition', () => {
    expect(check('packages/features/src/x/api/fetch-x.test.ts')).toBe(false);
    expect(check('packages/features/src/x/api/types.d.ts')).toBe(false);
    expect(check('packages/features/src/x/model/rules.ts')).toBe(false);
    expect(check('packages/app-shell/src/composition/PortsProvider.tsx')).toBe(false);
    expect(check('packages/app-shell/src/composition/create-error-reporter.ts')).toBe(false);
    expect(check('packages/app-shell/src/composition/create-server-ports.test.ts')).toBe(false);
  });
});

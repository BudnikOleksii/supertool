import { describe, expect, it } from 'vitest';

import { checkIsSurfaceFile } from './no-state-no-transport.mjs';

describe('checkIsSurfaceFile', () => {
  it('is true for every file of the surfaces package and nothing else', () => {
    expect(checkIsSurfaceFile('packages/surfaces/src/dashboard/ui/DashboardScreen.tsx')).toBe(true);
    expect(checkIsSurfaceFile('packages/features/src/a/ui/A.tsx')).toBe(false);
    expect(checkIsSurfaceFile('apps/money-tracker/src/app/page.tsx')).toBe(false);
  });
});

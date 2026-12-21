import { describe, expect, it } from 'vitest';

import { checkIsFactoryFile } from './no-direct-create-context.mjs';

describe('checkIsFactoryFile', () => {
  it('exempts only the strict-context library', () => {
    expect(
      checkIsFactoryFile('packages/shared/lib/src/strict-context/create-strict-context.ts'),
    ).toBe(true);
    expect(checkIsFactoryFile('packages/shared/lib/src/ports-context/ports-context.ts')).toBe(
      false,
    );
    expect(
      checkIsFactoryFile('packages/shell/src/components/sidebar-provider/SidebarProvider.tsx'),
    ).toBe(false);
  });
});

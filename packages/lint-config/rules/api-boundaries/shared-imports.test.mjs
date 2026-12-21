import { describe, expect, it } from 'vitest';

import { getSharedImportsProblem } from './shared-imports.mjs';

const FILE = 'apps/api/src/modules/users/users.service.ts';

const check = (specifier, file = FILE) => getSharedImportsProblem({ file, specifier });

describe('getSharedImportsProblem', () => {
  it('allows @supertool/core and @supertool/config with any sub-path', () => {
    expect(check('@supertool/core/src/currency')).toBeUndefined();
    expect(check('@supertool/config')).toBeUndefined();
  });

  it('forbids every other workspace package', () => {
    expect(check('@supertool/ui/src/button/Button')).toContain('T-44');
    expect(check('@supertool/adapter-env')).toBeDefined();
    expect(check('@supertool/core-extra/src/x')).toBeDefined();
  });

  it('reports @supertool/shared as the legacy entry', () => {
    expect(check('@supertool/shared/constants/locales')).toContain('legacy');
  });

  it('applies to apps/api only and ignores other packages', () => {
    expect(check('@supertool/ui/src/button/Button', 'apps/money-tracker/src/a.ts')).toBe(undefined);
    expect(check('@nestjs/common')).toBeUndefined();
  });
});

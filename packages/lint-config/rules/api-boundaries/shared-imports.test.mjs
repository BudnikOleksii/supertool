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

  it('allows the legacy @supertool/shared in an API test file (T-76)', () => {
    expect(
      check('@supertool/shared/constants/limits', 'apps/api/test/e2e/users.e2e.ts'),
    ).toBeUndefined();
    expect(
      check('@supertool/shared', 'apps/api/src/modules/users/users.service.spec.ts'),
    ).toBeUndefined();
  });

  it('forbids every other workspace package in an API test file', () => {
    expect(check('@supertool/ui/src/button/Button', 'apps/api/test/e2e/users.e2e.ts')).toContain(
      'T-44',
    );
    expect(
      check('@supertool/shell', 'apps/api/src/modules/users/users.service.spec.ts'),
    ).toBeDefined();
    expect(check('@supertool/shared-extra', 'apps/api/test/setup.ts')).toBeDefined();
  });

  it('applies to apps/api only and ignores other packages', () => {
    expect(check('@supertool/ui/src/button/Button', 'apps/money-tracker/src/a.ts')).toBe(undefined);
    expect(check('@nestjs/common')).toBeUndefined();
  });
});

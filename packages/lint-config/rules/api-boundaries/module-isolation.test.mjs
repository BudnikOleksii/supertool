import { describe, expect, it } from 'vitest';

import { getModuleIsolationProblem } from './module-isolation.mjs';

const SERVICE = 'apps/api/src/modules/analytics/analytics.service.ts';

const check = (file, specifier) => getModuleIsolationProblem({ file, specifier });

describe('getModuleIsolationProblem', () => {
  it('forbids a foreign repository, DTO or nested file', () => {
    expect(check(SERVICE, '../users/users.repository')).toContain('modules/users');
    expect(check(SERVICE, '../users/dtos/user-response.dto')).toBeDefined();
    expect(check(SERVICE, '../users/export/users-export.service')).toBeDefined();
  });

  it('allows the module class and services at the root of a foreign module', () => {
    expect(check(SERVICE, '../users/users.service')).toBeUndefined();
    expect(check(SERVICE, '../users/users.module')).toBeUndefined();
  });

  it('allows any file of the own module', () => {
    expect(check(SERVICE, './analytics.repository')).toBeUndefined();
    expect(check(SERVICE, './dtos/trend-response.dto')).toBeUndefined();
  });

  it('applies only to files inside src/modules/', () => {
    expect(check('apps/api/src/app/app.module.ts', '../modules/users/users.repository')).toBe(
      undefined,
    );
    expect(check(SERVICE, '../../shared/guards/auth.guard')).toBeUndefined();
    expect(check(SERVICE, '@nestjs/common')).toBeUndefined();
  });
});

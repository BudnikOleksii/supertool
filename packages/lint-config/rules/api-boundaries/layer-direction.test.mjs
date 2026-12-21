import { describe, expect, it } from 'vitest';

import { getLayerDirectionProblem } from './layer-direction.mjs';

const MODULE = 'apps/api/src/modules/users';

const check = (file, specifier) => getLayerDirectionProblem({ file, specifier });

describe('getLayerDirectionProblem', () => {
  it('forbids a controller to import a repository', () => {
    expect(check(`${MODULE}/users.controller.ts`, './users.repository')).toContain('controller');
  });

  it('forbids a service to import a controller', () => {
    expect(check(`${MODULE}/users.service.ts`, './users.controller')).toContain('service');
  });

  it('allows drizzle-orm only in repositories and src/database/', () => {
    expect(check(`${MODULE}/users.service.ts`, 'drizzle-orm')).toContain('drizzle-orm');
    expect(check('apps/api/src/auth/auth.ts', 'drizzle-orm/node-postgres')).toBeDefined();
    expect(check(`${MODULE}/users.repository.ts`, 'drizzle-orm')).toBeUndefined();
    expect(check('apps/api/src/database/schemas/users.ts', 'drizzle-orm/pg-core')).toBeUndefined();
  });

  it('forbids layered code other than repositories to import src/database/', () => {
    expect(check(`${MODULE}/users.service.ts`, '../../database/database.types')).toBeDefined();
    expect(
      check(`${MODULE}/users.controller.ts`, '../../database/database.constants'),
    ).toBeDefined();
    expect(
      check('apps/api/src/shared/guards/auth.guard.ts', '../../database/generate-id'),
    ).toBeDefined();
    expect(check(`${MODULE}/users.repository.ts`, '../../database/schemas/users')).toBeUndefined();
  });

  it('allows the database enums everywhere, for DTO enum values', () => {
    expect(
      check(`${MODULE}/dtos/user-response.dto.ts`, '../../../database/schemas/enums'),
    ).toBeUndefined();
  });

  it('leaves the composition root and tests alone', () => {
    expect(check('apps/api/src/app/app.module.ts', '../database/database.module')).toBeUndefined();
    expect(check('apps/api/src/main.ts', './database/prepare-database')).toBeUndefined();
    expect(check('apps/api/test/integration/users.integration.spec.ts', 'drizzle-orm')).toBe(
      undefined,
    );
    expect(check(`${MODULE}/users.service.spec.ts`, './users.controller')).toBeUndefined();
  });

  it('ignores files outside apps/api', () => {
    expect(check('apps/money-tracker/src/users.service.ts', 'drizzle-orm')).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';

import { checkIsApiTestFile, getFileStem, resolveImportTarget } from './api-import.mjs';

const FILE = 'apps/api/src/modules/users/users.service.ts';

describe('resolveImportTarget', () => {
  it('resolves a relative specifier against the importing file and drops the extension', () => {
    expect(resolveImportTarget({ file: FILE, specifier: '../../database/generate-id.js' })).toBe(
      'apps/api/src/database/generate-id',
    );
    expect(resolveImportTarget({ file: FILE, specifier: './users.repository' })).toBe(
      'apps/api/src/modules/users/users.repository',
    );
  });

  it('leaves a package specifier unresolved', () => {
    expect(resolveImportTarget({ file: FILE, specifier: 'drizzle-orm' })).toBeUndefined();
    expect(resolveImportTarget({ file: FILE, specifier: '.prettierrc' })).toBeUndefined();
  });
});

describe('checkIsApiTestFile', () => {
  it('treats spec files and the test directory as tests', () => {
    expect(checkIsApiTestFile('apps/api/src/modules/users/users.service.spec.ts')).toBe(true);
    expect(checkIsApiTestFile('apps/api/test/helpers/postgres-container.ts')).toBe(true);
    expect(checkIsApiTestFile(FILE)).toBe(false);
  });
});

describe('getFileStem', () => {
  it('keeps the layer suffix and drops the extension', () => {
    expect(getFileStem(FILE)).toBe('users.service');
  });
});

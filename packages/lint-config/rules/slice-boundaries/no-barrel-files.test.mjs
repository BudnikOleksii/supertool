import { describe, expect, it } from 'vitest';

import {
  checkIsIndexFile,
  checkIsInLayerPackage,
  checkIsReexportOnlyBody,
} from './no-barrel-files.mjs';

const IMPORT = { type: 'ImportDeclaration' };
const EXPORT_ALL = { type: 'ExportAllDeclaration' };
const EXPORT_LIST = { type: 'ExportNamedDeclaration', declaration: null };
const EXPORT_CONST = {
  type: 'ExportNamedDeclaration',
  declaration: { type: 'VariableDeclaration' },
};
const DIRECTIVE = { type: 'ExpressionStatement', directive: 'use client' };
const CONST = { type: 'VariableDeclaration' };

describe('checkIsReexportOnlyBody', () => {
  it('finds a file that only re-exports, also behind a directive or an import', () => {
    expect(checkIsReexportOnlyBody([EXPORT_ALL, EXPORT_LIST])).toBe(true);
    expect(checkIsReexportOnlyBody([DIRECTIVE, IMPORT, EXPORT_LIST])).toBe(true);
  });

  it('accepts a file with its own code, and an empty file or one with imports only', () => {
    expect(checkIsReexportOnlyBody([IMPORT, EXPORT_LIST, CONST])).toBe(false);
    expect(checkIsReexportOnlyBody([EXPORT_CONST])).toBe(false);
    expect(checkIsReexportOnlyBody([])).toBe(false);
    expect(checkIsReexportOnlyBody([IMPORT])).toBe(false);
  });
});

describe('scope', () => {
  it('recognises index files', () => {
    expect(checkIsIndexFile('packages/features/src/a/index.ts')).toBe(true);
    expect(checkIsIndexFile('packages/features/src/a/ui/index.tsx')).toBe(true);
    expect(checkIsIndexFile('packages/features/src/a/ui/indexer.ts')).toBe(false);
  });

  it('checks the layer packages only', () => {
    expect(checkIsInLayerPackage('packages/shared/core/src/a.ts')).toBe(true);
    expect(checkIsInLayerPackage('packages/stylelint-config/index.js')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import {
  convertToKebabCase,
  getPackageName,
  parseLayerPath,
  resolveSpecifier,
} from './layer-path.mjs';

describe('parseLayerPath', () => {
  it('splits a slice file into layer, slice, segment and the path inside the segment', () => {
    expect(
      parseLayerPath('packages/features/src/transactions-export/ui/export-menu/use-export-menu.ts'),
    ).toMatchObject({
      layer: 'features',
      sliced: true,
      slice: 'transactions-export',
      segment: 'ui',
      inSegmentList: ['export-menu', 'use-export-menu.ts'],
    });
  });

  it('has no slice for a file directly under src and no segment for a file in the slice root', () => {
    expect(parseLayerPath('packages/features/src/a.ts')).toMatchObject({ slice: undefined });
    expect(parseLayerPath('packages/features/src/x/a.ts')).toMatchObject({
      slice: 'x',
      segment: undefined,
    });
  });

  it('knows the unsliced layer packages and nothing else', () => {
    expect(parseLayerPath('packages/shared/core/src/ports/backend-api.ts')).toMatchObject({
      layer: 'core',
      sliced: false,
    });
    expect(parseLayerPath('packages/shared/ui/src/button/Button.tsx')).toMatchObject({
      layer: 'ui',
      sliced: false,
    });
    expect(parseLayerPath('packages/ui/src/button/Button.tsx')).toBeUndefined();
    expect(parseLayerPath('packages/shared/src/constants/a.ts')).toBeUndefined();
    expect(parseLayerPath('apps/money-tracker/src/app/page.tsx')).toBeUndefined();
  });
});

describe('resolveSpecifier', () => {
  const repoPath = 'packages/features/src/transactions-list/ui/TransactionCard.tsx';

  it('resolves a relative specifier against the importing file', () => {
    expect(resolveSpecifier({ specifier: '../../bulk-delete/ui/X', repoPath })).toMatchObject({
      viaPackage: false,
      layer: 'features',
      slice: 'bulk-delete',
      segment: 'ui',
    });
  });

  it('resolves a package specifier, also one without src', () => {
    expect(
      resolveSpecifier({ specifier: '@supertool/entities/src/period/model/x', repoPath }),
    ).toMatchObject({ viaPackage: true, layer: 'entities', slice: 'period', segment: 'model' });
    expect(resolveSpecifier({ specifier: '@supertool/features', repoPath })).toMatchObject({
      layer: 'features',
      partList: undefined,
    });
  });

  it('returns undefined for an external package', () => {
    expect(resolveSpecifier({ specifier: 'react', repoPath })).toBeUndefined();
  });
});

describe('helpers', () => {
  it('kebab-cases a component name', () => {
    expect(convertToKebabCase('ExportMenu')).toBe('export-menu');
    expect(convertToKebabCase('CSVExportMenu')).toBe('csv-export-menu');
  });

  it('gets the package name of a specifier', () => {
    expect(getPackageName('@hey-api/client-fetch/x')).toBe('@hey-api/client-fetch');
    expect(getPackageName('next/headers')).toBe('next');
  });
});

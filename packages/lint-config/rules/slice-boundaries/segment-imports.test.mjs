import { describe, expect, it } from 'vitest';

import { getSegmentImportProblem, WHOLE_MODULE } from './segment-imports.mjs';

const check = ({ segment, specifier, typeOnly = false, valueNameList = [WHOLE_MODULE] }) =>
  getSegmentImportProblem({
    repoPath: `packages/features/src/transactions-export/${segment}/a.ts`,
    specifier,
    typeOnly,
    valueNameList,
  });

const checkTestFile = ({ segment, specifier }) =>
  getSegmentImportProblem({
    repoPath: `packages/features/src/transactions-export/${segment}/a.test.tsx`,
    specifier,
    typeOnly: false,
    valueNameList: [WHOLE_MODULE],
  });

describe('the allow-list of getSegmentImportProblem', () => {
  it.each([
    ['ui', '@dnd-kit/core'],
    ['ui', 'jotai'],
    ['ui', 'zod'],
    ['api', 'axios'],
    ['api', 'react-hook-form'],
    ['api', '@supertool/lib/src/debounce/use-debounced-callback'],
    ['model', 'jotai'],
    ['model', '@supertool/lib/src/action-state/action-state'],
    ['model', 'node:fs'],
  ])('rejects in %s the unlisted %s', (segment, specifier) => {
    expect(check({ segment, specifier })).toContain('not in the list');
  });

  it.each([
    ['ui', 'recharts'],
    ['ui', '@hookform/resolvers/zod'],
    ['ui', '@supertool/core/src/api-contract/types.gen'],
    ['ui', '@supertool/entities/src/session/ui/ActionErrorMessage'],
    ['api', 'server-only'],
    ['api', 'next/cache'],
    ['api', '@supertool/lib/src/action-state/to-action-state'],
    ['model', 'zod'],
    ['model', 'zustand'],
    ['model', '@supertool/core/src/app-error/error-codes'],
  ])('accepts in %s the listed %s', (segment, specifier) => {
    expect(check({ segment, specifier })).toBeUndefined();
  });

  it('does not take a package for another one whose name it starts with', () => {
    expect(check({ segment: 'model', specifier: 'zod-to-json-schema' })).toBeDefined();
  });

  it('lets a test import the test tools of its segment', () => {
    expect(checkTestFile({ segment: 'ui', specifier: '@testing-library/react' })).toBeUndefined();
    expect(
      checkTestFile({ segment: 'api', specifier: '@supertool/port-fakes/src/x' }),
    ).toBeUndefined();
    expect(checkTestFile({ segment: 'model', specifier: 'vitest' })).toBeUndefined();
    expect(checkTestFile({ segment: 'model', specifier: '@testing-library/react' })).toBeDefined();
    expect(check({ segment: 'ui', specifier: '@testing-library/react' })).toBeDefined();
  });
});

describe('getSegmentImportProblem', () => {
  it('keeps React, Next.js and next-intl out of model and lib', () => {
    ['react', 'react-dom/client', 'next/navigation', 'next-intl/server'].forEach((specifier) => {
      expect(check({ segment: 'model', specifier })).toBeDefined();
      expect(check({ segment: 'lib', specifier })).toBeDefined();
    });
  });

  it('lets model name a port type but not import a port value', () => {
    const specifier = '@supertool/core/src/ports/backend-api';

    expect(check({ segment: 'model', specifier, typeOnly: true })).toBeUndefined();
    expect(check({ segment: 'model', specifier })).toBeDefined();
  });

  it('lets lib import only primitives and config', () => {
    expect(
      check({ segment: 'lib', specifier: '@supertool/core/src/primitives/x/y' }),
    ).toBeUndefined();
    expect(check({ segment: 'lib', specifier: '@supertool/config/src/x/y' })).toBeUndefined();
    expect(check({ segment: 'lib', specifier: 'zod' })).toBeDefined();
  });

  it('lets only a test of lib import vitest, and nothing else on top', () => {
    const checkTest = (specifier) =>
      getSegmentImportProblem({
        repoPath: 'packages/features/src/transactions-export/lib/a.test.ts',
        specifier,
        typeOnly: false,
        valueNameList: [WHOLE_MODULE],
      });

    expect(checkTest('vitest')).toBeUndefined();
    expect(checkTest('react')).toBeDefined();
    expect(check({ segment: 'lib', specifier: 'vitest' })).toBeDefined();
  });

  it('lets api take cache from React and nothing else', () => {
    expect(check({ segment: 'api', specifier: 'react', valueNameList: ['cache'] })).toBeUndefined();
    expect(check({ segment: 'api', specifier: 'react', valueNameList: [] })).toBeUndefined();
    expect(
      check({ segment: 'api', specifier: 'react', valueNameList: ['cache', 'useState'] }),
    ).toBeDefined();
    expect(check({ segment: 'api', specifier: 'next/headers' })).toBeDefined();
    expect(
      check({ segment: 'api', specifier: '@supertool/lib/src/ports-context/x' }),
    ).toBeDefined();
    expect(check({ segment: 'api', specifier: 'next-intl/server' })).toBeUndefined();
  });

  it('keeps adapters, next/headers, next/cache and vendor SDKs out of ui', () => {
    [
      '@supertool/adapter-auth/src/x',
      'next/headers',
      'next/cache',
      '@hey-api/client-fetch',
    ].forEach((specifier) => {
      expect(check({ segment: 'ui', specifier })).toBeDefined();
    });
    expect(check({ segment: 'ui', specifier: 'next-intl' })).toBeUndefined();
  });

  it('limits the lower-layer segments model and api may import', () => {
    expect(
      check({ segment: 'model', specifier: '@supertool/entities/src/a/model/b' }),
    ).toBeUndefined();
    expect(check({ segment: 'model', specifier: '@supertool/entities/src/a/ui/B' })).toBeDefined();
    expect(check({ segment: 'api', specifier: '@supertool/entities/src/a/api/b' })).toBeUndefined();
    expect(check({ segment: 'api', specifier: '@supertool/entities/src/a/ui/B' })).toBeDefined();
  });

  it('ignores relative imports, the own slice and files outside a segment', () => {
    expect(check({ segment: 'lib', specifier: './x' })).toBeUndefined();
    expect(
      check({ segment: 'lib', specifier: '@supertool/features/src/transactions-export/lib/x' }),
    ).toBeUndefined();
    expect(
      getSegmentImportProblem({
        repoPath: 'apps/money-tracker/src/a.ts',
        specifier: 'react',
        typeOnly: false,
        valueNameList: [WHOLE_MODULE],
      }),
    ).toBeUndefined();
  });
});

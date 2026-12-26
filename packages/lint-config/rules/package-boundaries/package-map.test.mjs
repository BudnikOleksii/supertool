import { describe, expect, it } from 'vitest';

import {
  checkIsTestFile,
  EDGE_MAP,
  getDeclareVerdict,
  getImportVerdict,
  getPackageType,
  IMPORT_VERDICT,
  PACKAGE_TYPE,
} from './package-map.mjs';

const { ALLOWED, FORBIDDEN, TEST_ONLY } = IMPORT_VERDICT;

describe('getPackageType', () => {
  it('classifies the target packages by name', () => {
    expect(getPackageType('@supertool/features')).toBe(PACKAGE_TYPE.FEATURES);
    expect(getPackageType('@supertool/core')).toBe(PACKAGE_TYPE.CORE);
    expect(getPackageType('@supertool/port-fakes')).toBe(PACKAGE_TYPE.TEST_TOOLING);
    expect(getPackageType('@supertool/storybook')).toBe(PACKAGE_TYPE.TOOLING_APP);
  });

  it('classifies apps/money-tracker as a tool app, also by its name alone', () => {
    expect(getPackageType('@supertool/money-tracker', 'apps/money-tracker')).toBe(PACKAGE_TYPE.APP);
    expect(getPackageType('@supertool/money-tracker')).toBe(PACKAGE_TYPE.APP);
  });

  it('classifies every @supertool/adapter-* as an adapter', () => {
    expect(getPackageType('@supertool/adapter-auth')).toBe(PACKAGE_TYPE.ADAPTER);
  });

  it('classifies an unnamed package of apps/<tool> as a tool app, and nothing deeper', () => {
    expect(getPackageType('@supertool/budget', 'apps/budget')).toBe(PACKAGE_TYPE.APP);
    expect(getPackageType('@supertool/budget', 'apps/budget/nested')).toBeUndefined();
    expect(getPackageType('@supertool/budget', 'packages/budget')).toBeUndefined();
  });

  it('leaves a package that is not in the map unclassified', () => {
    ['@supertool/unmapped', '@supertool/unknown', undefined].forEach((name) => {
      expect(getPackageType(name, 'packages/x')).toBeUndefined();
    });
  });
});

describe('EDGE_MAP', () => {
  it('has an entry for every package type', () => {
    expect(Object.keys(EDGE_MAP).toSorted()).toEqual(Object.values(PACKAGE_TYPE).toSorted());
  });

  it('lets only app-shell reach an adapter', () => {
    const typeList = Object.entries(EDGE_MAP)
      .filter(([, edge]) => edge.importList.includes(PACKAGE_TYPE.ADAPTER))
      .map(([type]) => type);

    expect(typeList).toEqual([PACKAGE_TYPE.APP_SHELL]);
  });
});

describe('getImportVerdict', () => {
  const decide = (importerType, targetType, isTestFile = false) =>
    getImportVerdict({ importerType, targetType, isTestFile });

  it('allows the edges of §2 and forbids the rest', () => {
    expect(decide(PACKAGE_TYPE.SURFACES, PACKAGE_TYPE.FEATURES)).toBe(ALLOWED);
    expect(decide(PACKAGE_TYPE.FEATURES, PACKAGE_TYPE.SURFACES)).toBe(FORBIDDEN);
    expect(decide(PACKAGE_TYPE.CONFIG, PACKAGE_TYPE.CORE)).toBe(ALLOWED);
    expect(decide(PACKAGE_TYPE.CORE, PACKAGE_TYPE.CONFIG)).toBe(FORBIDDEN);
    expect(decide(PACKAGE_TYPE.APP, PACKAGE_TYPE.FEATURES)).toBe(FORBIDDEN);
  });

  it('lets a tool app import surfaces, app-shell, config and tooling, and nothing else', () => {
    const allowedTypeList = Object.values(PACKAGE_TYPE).filter(
      (targetType) => decide(PACKAGE_TYPE.APP, targetType, true) !== FORBIDDEN,
    );

    expect(allowedTypeList.toSorted()).toEqual(['app-shell', 'config', 'surfaces', 'tooling']);
  });

  it('allows tooling packages from anywhere', () => {
    expect(decide(PACKAGE_TYPE.CORE, PACKAGE_TYPE.TOOLING)).toBe(ALLOWED);
  });

  it('allows the port fakes in the test files of a layer package only', () => {
    expect(decide(PACKAGE_TYPE.FEATURES, PACKAGE_TYPE.TEST_TOOLING, true)).toBe(ALLOWED);
    expect(decide(PACKAGE_TYPE.FEATURES, PACKAGE_TYPE.TEST_TOOLING)).toBe(TEST_ONLY);
    expect(decide(PACKAGE_TYPE.UI, PACKAGE_TYPE.TEST_TOOLING, true)).toBe(FORBIDDEN);
    expect(decide(PACKAGE_TYPE.TOOLING_APP, PACKAGE_TYPE.TEST_TOOLING)).toBe(ALLOWED);
  });
});

describe('getDeclareVerdict', () => {
  it('accepts the port fakes only as a devDependency of a layer package', () => {
    const decide = (section) =>
      getDeclareVerdict({
        importerType: PACKAGE_TYPE.ENTITIES,
        targetType: PACKAGE_TYPE.TEST_TOOLING,
        section,
      });

    expect(decide('devDependencies')).toBe(ALLOWED);
    expect(decide('dependencies')).toBe(TEST_ONLY);
  });

  it('lets e2e declare the apps it drives, without an import edge', () => {
    expect(
      getDeclareVerdict({ importerType: PACKAGE_TYPE.E2E_APP, targetType: PACKAGE_TYPE.API_APP }),
    ).toBe(ALLOWED);
    expect(
      getImportVerdict({ importerType: PACKAGE_TYPE.E2E_APP, targetType: PACKAGE_TYPE.API_APP }),
    ).toBe(FORBIDDEN);
  });
});

describe('checkIsTestFile', () => {
  it('matches test and spec files only', () => {
    expect(checkIsTestFile('src/a/ui/A.test.tsx')).toBe(true);
    expect(checkIsTestFile('src/a.spec.ts')).toBe(true);
    expect(checkIsTestFile('src/a/ui/A.tsx')).toBe(false);
    expect(checkIsTestFile('src/testing/a.ts')).toBe(false);
  });
});

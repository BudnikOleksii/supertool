import { describe, expect, it } from 'vitest';

import { getAdapterIsolationProblem } from './adapter-isolation.mjs';
import { getLayerDirectionProblem } from './layer-direction.mjs';
import { PACKAGE_TYPE } from './package-map.mjs';
import { getSharedSubpathProblem } from './shared-subpaths.mjs';

const preparePackage = (type, name = `@supertool/${type}`, subpath = 'src/a/ui/A.tsx') => ({
  type,
  name,
  subpath,
});
const prepareTarget = (type, subpath = '', name = `@supertool/${type}`) => ({
  type,
  name,
  subpath,
});

describe('getLayerDirectionProblem', () => {
  it('reports an edge §2 does not list', () => {
    const actual = getLayerDirectionProblem({
      importer: preparePackage(PACKAGE_TYPE.FEATURES),
      target: prepareTarget(PACKAGE_TYPE.SURFACES),
    });

    expect(actual).toContain('must not import @supertool/surfaces');
  });

  it('reports an import of a package that has no type', () => {
    const actual = getLayerDirectionProblem({
      importer: preparePackage(PACKAGE_TYPE.LEGACY_APP),
      target: prepareTarget(undefined, '', '@supertool/unknown'),
    });

    expect(actual).toContain('no type in the package map');
  });

  it('leaves unclassified importers, the API app and every adapter edge to other rules', () => {
    [
      { importer: undefined, target: prepareTarget(PACKAGE_TYPE.SURFACES) },
      { importer: preparePackage(undefined), target: prepareTarget(PACKAGE_TYPE.SURFACES) },
      {
        importer: preparePackage(PACKAGE_TYPE.API_APP),
        target: prepareTarget(undefined, '', '@supertool/unknown'),
      },
      {
        importer: preparePackage(PACKAGE_TYPE.ADAPTER),
        target: prepareTarget(PACKAGE_TYPE.LIB),
      },
      {
        importer: preparePackage(PACKAGE_TYPE.FEATURES),
        target: prepareTarget(PACKAGE_TYPE.ADAPTER),
      },
    ].forEach((input) => {
      expect(getLayerDirectionProblem(input)).toBeUndefined();
    });
  });

  it('allows the port fakes from a test file only', () => {
    const target = prepareTarget(PACKAGE_TYPE.TEST_TOOLING);
    const testImporter = preparePackage(PACKAGE_TYPE.FEATURES, undefined, 'src/a/ui/A.test.tsx');

    expect(getLayerDirectionProblem({ importer: testImporter, target })).toBeUndefined();
    expect(
      getLayerDirectionProblem({ importer: preparePackage(PACKAGE_TYPE.FEATURES), target }),
    ).toContain('only from a test file');
  });
});

describe('getAdapterIsolationProblem', () => {
  const adapter = preparePackage(PACKAGE_TYPE.ADAPTER, '@supertool/adapter-env', 'src/a.ts');

  it('lets an adapter import core and tooling and nothing else internal', () => {
    [PACKAGE_TYPE.CORE, PACKAGE_TYPE.TOOLING].forEach((type) => {
      expect(
        getAdapterIsolationProblem({ importer: adapter, target: prepareTarget(type) }),
      ).toBeUndefined();
    });
    expect(
      getAdapterIsolationProblem({ importer: adapter, target: prepareTarget(PACKAGE_TYPE.LIB) }),
    ).toContain('nothing internal except @supertool/core');
  });

  it('lets only the composition roots of app-shell import an adapter', () => {
    const target = prepareTarget(PACKAGE_TYPE.ADAPTER, 'src/a', '@supertool/adapter-auth');
    const prepareShell = (subpath) => preparePackage(PACKAGE_TYPE.APP_SHELL, undefined, subpath);

    expect(
      getAdapterIsolationProblem({ importer: prepareShell('src/composition/a.ts'), target }),
    ).toBeUndefined();
    expect(
      getAdapterIsolationProblem({ importer: prepareShell('src/providers/a.ts'), target }),
    ).toContain('outside src/composition/');
    expect(getAdapterIsolationProblem({ importer: undefined, target })).toContain(
      'a file outside every package',
    );
  });
});

describe('getSharedSubpathProblem', () => {
  const check = (importer, target) => getSharedSubpathProblem({ importer, target });
  const ui = preparePackage(PACKAGE_TYPE.UI, undefined, 'src/components/a/A.tsx');
  const portsContext = prepareTarget(PACKAGE_TYPE.LIB, 'src/ports-context/ports-context');

  it('lets ui import only core/src/primitives and lib/src/strict-context', () => {
    expect(check(ui, prepareTarget(PACKAGE_TYPE.CORE, 'src/primitives/money/x'))).toBeUndefined();
    expect(check(ui, prepareTarget(PACKAGE_TYPE.LIB, 'src/strict-context/x'))).toBeUndefined();
    expect(check(ui, prepareTarget(PACKAGE_TYPE.CORE, 'src/ports/backend-api'))).toBeDefined();
    expect(check(ui, prepareTarget(PACKAGE_TYPE.CORE, ''))).toBeDefined();
    expect(check(ui, prepareTarget(PACKAGE_TYPE.CORE, 'src/primitives-extra/x'))).toBeDefined();
    expect(check(ui, portsContext)).toBeDefined();
  });

  it('keeps ports-context out of model, lib, entity ui and surfaces', () => {
    const prepareImporter = (type, subpath) => preparePackage(type, undefined, subpath);

    expect(
      check(prepareImporter(PACKAGE_TYPE.FEATURES, 'src/a/model/x.ts'), portsContext),
    ).toBeDefined();
    expect(
      check(prepareImporter(PACKAGE_TYPE.WIDGETS, 'src/a/lib/x.ts'), portsContext),
    ).toBeDefined();
    expect(
      check(prepareImporter(PACKAGE_TYPE.ENTITIES, 'src/a/ui/X.tsx'), portsContext),
    ).toBeDefined();
    expect(
      check(prepareImporter(PACKAGE_TYPE.SURFACES, 'src/a/ui/X.tsx'), portsContext),
    ).toBeDefined();
    expect(
      check(prepareImporter(PACKAGE_TYPE.FEATURES, 'src/a/ui/X.tsx'), portsContext),
    ).toBeUndefined();
    expect(
      check(prepareImporter(PACKAGE_TYPE.WIDGETS, 'src/a/ui/X.tsx'), portsContext),
    ).toBeUndefined();
  });

  it('lets storybook import only the ui segment of a slice', () => {
    const storybook = preparePackage(PACKAGE_TYPE.TOOLING_APP, undefined, 'src/stories/A.tsx');

    expect(
      check(storybook, prepareTarget(PACKAGE_TYPE.FEATURES, 'src/export/ui/ExportMenu')),
    ).toBeUndefined();
    expect(
      check(storybook, prepareTarget(PACKAGE_TYPE.FEATURES, 'src/export/model/format')),
    ).toBeDefined();
    expect(check(storybook, prepareTarget(PACKAGE_TYPE.UI, 'src/components/x'))).toBeUndefined();
  });
});

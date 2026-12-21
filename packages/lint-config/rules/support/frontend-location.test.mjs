import { describe, expect, it } from 'vitest';

import {
  checkIsAppShellArea,
  checkIsSegment,
  getFrontendLocation,
  UNIT,
} from './frontend-location.mjs';

describe('getFrontendLocation', () => {
  it('leaves the API, the tooling apps, the tooling packages, scripts and root files out of scope', () => {
    [
      'apps/api/src/main.ts',
      'apps/e2e/src/specs/theme.spec.ts',
      'apps/storybook/src/stories/Button.stories.tsx',
      'packages/lint-config/rules/registry.mjs',
      'packages/typescript-config/base.json',
      'scripts/ops/pre-push.mjs',
      'commitlint.config.ts',
    ].forEach((file) => {
      expect(getFrontendLocation(file)).toBeUndefined();
    });
  });

  it('finds the slice and the segment of a layer file', () => {
    expect(
      getFrontendLocation('packages/features/src/transaction-form/api/create-action.ts'),
    ).toMatchObject({
      unit: UNIT.LAYER,
      name: 'features',
      slice: 'transaction-form',
      segment: 'api',
    });
  });

  it('has no segment for a file directly under a slice, and no slice for a file directly under src', () => {
    expect(getFrontendLocation('packages/widgets/src/auth/auth-client.ts')).toMatchObject({
      slice: 'auth',
      segment: undefined,
    });
    expect(getFrontendLocation('packages/widgets/src/global.d.ts')).toMatchObject({
      slice: undefined,
      declarationFile: true,
    });
  });

  it('treats both homes of @supertool/ui as the ui kit', () => {
    expect(getFrontendLocation('packages/ui/src/components/atoms/avatar/Avatar.tsx').unit).toBe(
      UNIT.UI_KIT,
    );
    expect(getFrontendLocation('packages/shared/ui/src/components/Avatar.tsx').unit).toBe(
      UNIT.UI_KIT,
    );
  });

  it('keeps the legacy @supertool/shared apart from the shared segment packages', () => {
    expect(getFrontendLocation('packages/shared/src/constants/pagination.ts').unit).toBe(
      UNIT.LEGACY,
    );
    expect(getFrontendLocation('packages/shared/core/src/ports/backend-api.ts').unit).toBe(
      UNIT.CORE,
    );
    expect(
      getFrontendLocation('packages/shared/lib/src/i18n-navigation/navigation.ts'),
    ).toMatchObject({ unit: UNIT.LIB, libName: 'i18n-navigation' });
  });

  it('names the adapter', () => {
    expect(getFrontendLocation('packages/adapters/env/src/read-env.ts')).toMatchObject({
      unit: UNIT.ADAPTER,
      name: 'env',
    });
  });

  it('recognises route files, the proxy entry and next.config.ts of a tool app', () => {
    expect(getFrontendLocation('apps/money-tracker/src/app/[locale]/page.tsx').routeFile).toBe(
      true,
    );
    expect(
      getFrontendLocation('apps/money-tracker/src/app/[locale]/components/Hero.tsx').routeFile,
    ).toBe(false);
    expect(getFrontendLocation('apps/money-tracker/src/app/[locale]/page.test.tsx').routeFile).toBe(
      false,
    );
    expect(getFrontendLocation('apps/money-tracker/src/proxy.ts').proxyEntry).toBe(true);
    expect(getFrontendLocation('apps/money-tracker/src/lib/proxy.ts').proxyEntry).toBe(false);
    expect(getFrontendLocation('apps/money-tracker/next.config.ts').nextConfig).toBe(true);
  });

  it('marks root-level config files, but not a config file inside src', () => {
    expect(getFrontendLocation('apps/money-tracker/next.config.ts').rootConfig).toBe(true);
    expect(getFrontendLocation('packages/shared/openapi-ts.config.ts').rootConfig).toBe(true);
    expect(getFrontendLocation('packages/features/src/x/model/app.config.ts').rootConfig).toBe(
      false,
    );
  });

  it('marks test files', () => {
    expect(getFrontendLocation('packages/features/src/x/api/fetch-x.test.ts').testFile).toBe(true);
  });
});

describe('checkIsSegment and checkIsAppShellArea', () => {
  it('match the layer, the segment and the app-shell area', () => {
    const featureUi = getFrontendLocation('packages/features/src/x/ui/X.tsx');
    const composition = getFrontendLocation('packages/app-shell/src/composition/create-ports.ts');

    expect(checkIsSegment(featureUi, ['features'], 'ui')).toBe(true);
    expect(checkIsSegment(featureUi, ['entities'], 'ui')).toBe(false);
    expect(checkIsAppShellArea(composition, 'composition')).toBe(true);
    expect(checkIsAppShellArea(featureUi, 'composition')).toBe(false);
  });
});

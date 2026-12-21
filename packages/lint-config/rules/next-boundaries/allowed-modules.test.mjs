import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import { NEXT_MODULE_RULE_LIST } from './allowed-modules.mjs';

const checkIsAllowed = (file, source) =>
  getModuleProblem({
    source,
    location: getFrontendLocation(file),
    moduleRuleList: NEXT_MODULE_RULE_LIST,
  }) === undefined;

const ROUTE_FILE = 'apps/money-tracker/src/app/[locale]/dashboard/page.tsx';
const PROXY_ENTRY = 'apps/money-tracker/src/proxy.ts';
const NEXT_CONFIG = 'apps/money-tracker/next.config.ts';
const APP_SHELL_PROXY = 'packages/app-shell/src/proxy/create-proxy.ts';
const APP_SHELL_SHELL = 'packages/app-shell/src/document/RootLayout.tsx';
const I18N_NAVIGATION = 'packages/shared/lib/src/i18n-navigation/navigation.ts';
const FEATURE_UI = 'packages/features/src/x/ui/X.tsx';
const FEATURE_API = 'packages/features/src/x/api/create-action.ts';
const FEATURE_MODEL = 'packages/features/src/x/model/rules.ts';
const ENTITY_UI = 'packages/entities/src/x/ui/X.tsx';
const ENTITY_API = 'packages/entities/src/x/api/fetch-x.ts';
const SURFACE_UI = 'packages/surfaces/src/x/ui/Screen.tsx';
const UI_KIT = 'packages/ui/src/components/atoms/link/Link.tsx';
const CORE = 'packages/shared/core/src/primitives/x.ts';
const ADAPTER = 'packages/adapters/auth/src/x.ts';

describe('NEXT_MODULE_RULE_LIST', () => {
  it('next/server: app-shell proxy and the proxy entry', () => {
    expect(checkIsAllowed(APP_SHELL_PROXY, 'next/server')).toBe(true);
    expect(checkIsAllowed(PROXY_ENTRY, 'next/server')).toBe(true);
    expect(checkIsAllowed(APP_SHELL_SHELL, 'next/server')).toBe(false);
    expect(checkIsAllowed(ADAPTER, 'next/server')).toBe(false);
  });

  it('next/cache: features/*/api only', () => {
    expect(checkIsAllowed(FEATURE_API, 'next/cache')).toBe(true);
    expect(checkIsAllowed(ENTITY_API, 'next/cache')).toBe(false);
    expect(checkIsAllowed(FEATURE_UI, 'next/cache')).toBe(false);
  });

  it('next/navigation: ui of features, widgets, surfaces; app-shell; route files', () => {
    expect(checkIsAllowed(FEATURE_UI, 'next/navigation')).toBe(true);
    expect(checkIsAllowed(SURFACE_UI, 'next/navigation')).toBe(true);
    expect(checkIsAllowed(APP_SHELL_SHELL, 'next/navigation')).toBe(true);
    expect(checkIsAllowed(ROUTE_FILE, 'next/navigation')).toBe(true);
    expect(checkIsAllowed(ENTITY_UI, 'next/navigation')).toBe(false);
    expect(checkIsAllowed(FEATURE_MODEL, 'next/navigation')).toBe(false);
  });

  it('next/link, next/image, next/dynamic: ui segments of every layer, not the ui kit', () => {
    expect(checkIsAllowed(ENTITY_UI, 'next/link')).toBe(true);
    expect(checkIsAllowed(FEATURE_UI, 'next/dynamic')).toBe(true);
    expect(checkIsAllowed(UI_KIT, 'next/link')).toBe(false);
    expect(checkIsAllowed(ROUTE_FILE, 'next/image')).toBe(false);
  });

  it('next/font: app-shell only', () => {
    expect(checkIsAllowed(APP_SHELL_SHELL, 'next/font/google')).toBe(true);
    expect(checkIsAllowed(ROUTE_FILE, 'next/font/google')).toBe(false);
  });

  it('next: route files, next.config.ts, app-shell, surfaces/*/ui', () => {
    [ROUTE_FILE, NEXT_CONFIG, APP_SHELL_SHELL, SURFACE_UI].forEach((file) => {
      expect(checkIsAllowed(file, 'next')).toBe(true);
    });
    [FEATURE_UI, CORE].forEach((file) => {
      expect(checkIsAllowed(file, 'next')).toBe(false);
    });
  });

  it('next-intl and next-intl/server: ui segments, features/*/api, app-shell, route files', () => {
    [ENTITY_UI, FEATURE_UI, SURFACE_UI, FEATURE_API, APP_SHELL_SHELL, ROUTE_FILE].forEach(
      (file) => {
        expect(checkIsAllowed(file, 'next-intl/server')).toBe(true);
      },
    );
    [ENTITY_API, FEATURE_MODEL, UI_KIT, CORE].forEach((file) => {
      expect(checkIsAllowed(file, 'next-intl')).toBe(false);
    });
  });

  it('next-intl/navigation and next-intl/routing: i18n-navigation only', () => {
    expect(checkIsAllowed(I18N_NAVIGATION, 'next-intl/navigation')).toBe(true);
    expect(checkIsAllowed(I18N_NAVIGATION, 'next-intl/routing')).toBe(true);
    expect(checkIsAllowed(APP_SHELL_SHELL, 'next-intl/routing')).toBe(false);
    expect(checkIsAllowed('packages/shared/lib/src/strict-context/x.ts', 'next-intl')).toBe(false);
  });

  it('next-intl/middleware and next-intl/plugin: app-shell proxy and next.config.ts', () => {
    expect(checkIsAllowed(APP_SHELL_PROXY, 'next-intl/middleware')).toBe(true);
    expect(checkIsAllowed(NEXT_CONFIG, 'next-intl/plugin')).toBe(true);
    expect(checkIsAllowed(PROXY_ENTRY, 'next-intl/middleware')).toBe(false);
  });

  it('a module without a row: i18n-navigation only', () => {
    expect(checkIsAllowed(ROUTE_FILE, 'next/script')).toBe(false);
    expect(checkIsAllowed(I18N_NAVIGATION, 'next/navigation')).toBe(true);
  });

  it('leaves next/headers and next-themes to the adapter-boundaries rules', () => {
    expect(checkIsAllowed(FEATURE_UI, 'next/headers')).toBe(true);
    expect(checkIsAllowed(FEATURE_MODEL, 'next-themes')).toBe(true);
  });
});

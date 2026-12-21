import {
  checkIsAppShellArea,
  checkIsSegment,
  LAYER,
  SEGMENT,
  UNIT,
} from '../support/frontend-location.mjs';
import { prepareModuleAllowListRule } from '../support/module-allow-list.mjs';
import { checkIsModuleOf } from '../support/visitor.mjs';

export const RULE_ID = 'next-boundaries/allowed-modules';

const I18N_NAVIGATION_LIB = 'i18n-navigation';
const MODULE_OWNED_ELSEWHERE_LIST = ['next/headers'];
const FRAMEWORK_PACKAGE_LIST = ['next', 'next-intl'];
const ROUTE_LAYER_LIST = [LAYER.FEATURES, LAYER.WIDGETS, LAYER.SURFACES];
const ALL_LAYER_LIST = Object.values(LAYER);

const checkIsI18nNavigation = (location) =>
  location.unit === UNIT.LIB && location.libName === I18N_NAVIGATION_LIB;

const checkIsAppShell = (location) => location.unit === UNIT.APP_SHELL;

const checkIsRouteFile = (location) => location.unit === UNIT.APP && location.routeFile;

const checkIsNextConfig = (location) => location.unit === UNIT.APP && location.nextConfig;

const checkIsAppShellProxy = (location) => checkIsAppShellArea(location, 'proxy');

const prepareExactMatcher = (moduleList) => (source) => moduleList.includes(source);

const prepareAllowed =
  (...checkList) =>
  (location) =>
    checkIsI18nNavigation(location) || checkList.some((check) => check(location));

const prepareUiSegmentCheck = (layerList) => (location) =>
  checkIsSegment(location, layerList, SEGMENT.UI);

export const NEXT_MODULE_RULE_LIST = [
  {
    match: prepareExactMatcher(MODULE_OWNED_ELSEWHERE_LIST),
    allowed: () => true,
    where: 'the place adapter-boundaries/cookies allows',
  },
  {
    match: prepareExactMatcher(['next/server']),
    allowed: prepareAllowed(
      checkIsAppShellProxy,
      (location) => location.unit === UNIT.APP && location.proxyEntry,
    ),
    where: "app-shell/src/proxy and the app's proxy.ts entry (§6)",
  },
  {
    match: prepareExactMatcher(['next/cache']),
    allowed: prepareAllowed((location) => checkIsSegment(location, [LAYER.FEATURES], SEGMENT.API)),
    where: 'the api segment of a feature (features/*/api, §6)',
  },
  {
    match: prepareExactMatcher(['next/navigation']),
    allowed: prepareAllowed(
      prepareUiSegmentCheck(ROUTE_LAYER_LIST),
      checkIsAppShell,
      checkIsRouteFile,
    ),
    where: 'the ui segments of features, widgets and surfaces, app-shell and route files (§6)',
  },
  {
    match: prepareExactMatcher(['next/dynamic', 'next/link', 'next/image']),
    allowed: prepareAllowed(prepareUiSegmentCheck(ALL_LAYER_LIST)),
    where: 'the ui segments of features, widgets, surfaces and entities (§6)',
  },
  {
    match: (source) => checkIsModuleOf(source, 'next/font'),
    allowed: prepareAllowed(checkIsAppShell),
    where: 'app-shell, the document shell (§6)',
  },
  {
    match: prepareExactMatcher(['next']),
    allowed: prepareAllowed(
      checkIsRouteFile,
      checkIsNextConfig,
      checkIsAppShell,
      prepareUiSegmentCheck([LAYER.SURFACES]),
    ),
    where: 'route files, next.config.ts, app-shell and surfaces/*/ui (§6)',
  },
  {
    match: prepareExactMatcher(['next-intl', 'next-intl/server']),
    allowed: prepareAllowed(
      prepareUiSegmentCheck(ALL_LAYER_LIST),
      (location) => checkIsSegment(location, [LAYER.FEATURES], SEGMENT.API),
      checkIsAppShell,
      checkIsRouteFile,
    ),
    where:
      'the ui segments of entities, features, widgets and surfaces, features/*/api, app-shell and route files (§6)',
  },
  {
    match: prepareExactMatcher(['next-intl/middleware', 'next-intl/plugin']),
    allowed: prepareAllowed(checkIsAppShellProxy, checkIsNextConfig),
    where: 'app-shell/src/proxy and next.config.ts (§6)',
  },
  {
    match: (source) =>
      FRAMEWORK_PACKAGE_LIST.some((packageName) => checkIsModuleOf(source, packageName)),
    allowed: checkIsI18nNavigation,
    where: '@supertool/lib/src/i18n-navigation (T-45); the module has no row of its own in §6',
  },
];

export const allowedModules = prepareModuleAllowListRule({
  description: 'Holds the Next.js and next-intl modules to the allow-list of §6.',
  moduleRuleList: NEXT_MODULE_RULE_LIST,
});

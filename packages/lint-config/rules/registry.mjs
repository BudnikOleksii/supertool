import { checkConfigFixtureCase, CONFIG_SEVERITY_ID } from '../contour/config-severity.mjs';
import { checkLimitsFixtureCase, LIMITS_ID } from '../contour/limits.mjs';
import { authSdk, RULE_ID as AUTH_SDK_ID } from './adapter-boundaries/auth-sdk.mjs';
import { backendSdk, RULE_ID as BACKEND_SDK_ID } from './adapter-boundaries/backend-sdk.mjs';
import { consoleRule, RULE_ID as CONSOLE_ID } from './adapter-boundaries/console.mjs';
import { cookies, RULE_ID as COOKIES_ID } from './adapter-boundaries/cookies.mjs';
import { processEnv, RULE_ID as PROCESS_ENV_ID } from './adapter-boundaries/process-env.mjs';
import { RULE_ID as UI_VENDORS_ID, uiVendors } from './adapter-boundaries/ui-vendors.mjs';
import { RULE_ID as WEB_STORAGE_ID, webStorage } from './adapter-boundaries/web-storage.mjs';
import {
  explicitInject,
  RULE_ID as EXPLICIT_INJECT_ID,
} from './api-boundaries/explicit-inject.mjs';
import {
  layerDirection,
  RULE_ID as API_LAYER_DIRECTION_ID,
} from './api-boundaries/layer-direction.mjs';
import {
  moduleIsolation,
  RULE_ID as MODULE_ISOLATION_ID,
} from './api-boundaries/module-isolation.mjs';
import { moneyString, RULE_ID as MONEY_STRING_ID } from './api-boundaries/money-string.mjs';
import { RULE_ID as SHARED_IMPORTS_ID, sharedImports } from './api-boundaries/shared-imports.mjs';
import { noUnsanctionedDisable, RULE_ID } from './contour/no-unsanctioned-disable.mjs';
import {
  allowedModules,
  RULE_ID as ALLOWED_MODULES_ID,
} from './next-boundaries/allowed-modules.mjs';
import {
  RULE_ID as SERVER_ONLY_MARKER_ID,
  serverOnlyMarker,
} from './next-boundaries/server-only-marker.mjs';
import {
  RULE_ID as USE_SERVER_PLACEMENT_ID,
  useServerPlacement,
} from './next-boundaries/use-server-placement.mjs';
import {
  adapterIsolation,
  RULE_ID as ADAPTER_ISOLATION_ID,
} from './package-boundaries/adapter-isolation.mjs';
import {
  checkDeclaredDependenciesFixtureCase,
  checkDeclaredDependenciesRepo,
  RULE_ID as DECLARED_DEPENDENCIES_ID,
} from './package-boundaries/declared-dependencies.mjs';
import {
  layerDirection as packageLayerDirection,
  RULE_ID as PACKAGE_LAYER_DIRECTION_ID,
} from './package-boundaries/layer-direction.mjs';
import {
  RULE_ID as SHARED_SUBPATHS_ID,
  sharedSubpaths,
} from './package-boundaries/shared-subpaths.mjs';
import {
  checkUnclassifiedPackageFixtureCase,
  checkUnclassifiedPackageRepo,
  RULE_ID as UNCLASSIFIED_PACKAGE_ID,
} from './package-boundaries/unclassified-package.mjs';

export const CHECK_KIND = {
  LINT: 'lint',
  SCRIPT: 'script',
};

export const CHECK_LIST = [
  { id: RULE_ID, kind: CHECK_KIND.LINT, rule: noUnsanctionedDisable },
  { id: PROCESS_ENV_ID, kind: CHECK_KIND.LINT, rule: processEnv },
  { id: WEB_STORAGE_ID, kind: CHECK_KIND.LINT, rule: webStorage },
  { id: COOKIES_ID, kind: CHECK_KIND.LINT, rule: cookies },
  { id: BACKEND_SDK_ID, kind: CHECK_KIND.LINT, rule: backendSdk },
  { id: AUTH_SDK_ID, kind: CHECK_KIND.LINT, rule: authSdk },
  { id: UI_VENDORS_ID, kind: CHECK_KIND.LINT, rule: uiVendors },
  { id: CONSOLE_ID, kind: CHECK_KIND.LINT, rule: consoleRule },
  { id: ALLOWED_MODULES_ID, kind: CHECK_KIND.LINT, rule: allowedModules },
  { id: USE_SERVER_PLACEMENT_ID, kind: CHECK_KIND.LINT, rule: useServerPlacement },
  { id: SERVER_ONLY_MARKER_ID, kind: CHECK_KIND.LINT, rule: serverOnlyMarker },
  { id: CONFIG_SEVERITY_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkConfigFixtureCase },
  { id: LIMITS_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkLimitsFixtureCase },
  { id: PACKAGE_LAYER_DIRECTION_ID, kind: CHECK_KIND.LINT, rule: packageLayerDirection },
  {
    id: UNCLASSIFIED_PACKAGE_ID,
    kind: CHECK_KIND.SCRIPT,
    checkFixtureCase: checkUnclassifiedPackageFixtureCase,
    checkRepo: checkUnclassifiedPackageRepo,
  },
  {
    id: DECLARED_DEPENDENCIES_ID,
    kind: CHECK_KIND.SCRIPT,
    checkFixtureCase: checkDeclaredDependenciesFixtureCase,
    checkRepo: checkDeclaredDependenciesRepo,
  },
  { id: ADAPTER_ISOLATION_ID, kind: CHECK_KIND.LINT, rule: adapterIsolation },
  { id: SHARED_SUBPATHS_ID, kind: CHECK_KIND.LINT, rule: sharedSubpaths },
  { id: API_LAYER_DIRECTION_ID, kind: CHECK_KIND.LINT, rule: layerDirection },
  { id: MODULE_ISOLATION_ID, kind: CHECK_KIND.LINT, rule: moduleIsolation },
  { id: EXPLICIT_INJECT_ID, kind: CHECK_KIND.LINT, rule: explicitInject },
  { id: MONEY_STRING_ID, kind: CHECK_KIND.LINT, rule: moneyString },
  { id: SHARED_IMPORTS_ID, kind: CHECK_KIND.LINT, rule: sharedImports },
];

export const getLintRuleIdList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind }) => kind === CHECK_KIND.LINT).map(({ id }) => id);

export const getRepoCheckList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind, checkRepo }) => kind === CHECK_KIND.SCRIPT && checkRepo !== undefined);

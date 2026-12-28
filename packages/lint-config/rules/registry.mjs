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
import { noDtoJsdoc, RULE_ID as NO_DTO_JSDOC_ID } from './api-boundaries/no-dto-jsdoc.mjs';
import {
  openapiEnumName,
  RULE_ID as OPENAPI_ENUM_NAME_ID,
} from './api-boundaries/openapi-enum-name.mjs';
import { apiProcessEnv, RULE_ID as API_PROCESS_ENV_ID } from './api-boundaries/process-env.mjs';
import { RULE_ID as SHARED_IMPORTS_ID, sharedImports } from './api-boundaries/shared-imports.mjs';
import {
  componentFcType,
  RULE_ID as COMPONENT_FC_TYPE_ID,
} from './code-conventions/component-fc-type.mjs';
import { directoryCase, RULE_ID as DIRECTORY_CASE_ID } from './code-conventions/directory-case.mjs';
import { noEnum, RULE_ID as NO_ENUM_ID } from './code-conventions/no-enum.mjs';
import {
  noExplanatoryComment,
  RULE_ID as NO_EXPLANATORY_COMMENT_ID,
} from './code-conventions/no-explanatory-comment.mjs';
import {
  pascalCaseFile,
  RULE_ID as PASCAL_CASE_FILE_ID,
} from './code-conventions/pascal-case-file.mjs';
import {
  RULE_ID as TEST_FILE_SUFFIX_ID,
  testFileSuffix,
} from './code-conventions/test-file-suffix.mjs';
import {
  RULE_ID as TRANSLATIONS_NAMESPACE_ID,
  translationsNamespace,
} from './code-conventions/translations-namespace.mjs';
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
import { hookReactions, RULE_ID as HOOK_REACTIONS_ID } from './slice-boundaries/hook-reactions.mjs';
import {
  noBarrelFiles,
  RULE_ID as NO_BARREL_FILES_ID,
} from './slice-boundaries/no-barrel-files.mjs';
import {
  noCrossSliceImport,
  RULE_ID as NO_CROSS_SLICE_IMPORT_ID,
} from './slice-boundaries/no-cross-slice-import.mjs';
import { privateAccess, RULE_ID as PRIVATE_ACCESS_ID } from './slice-boundaries/private-access.mjs';
import {
  RULE_ID as SEGMENT_DIRECTION_ID,
  segmentDirection,
} from './slice-boundaries/segment-direction.mjs';
import {
  RULE_ID as SEGMENT_IMPORTS_ID,
  segmentImports,
} from './slice-boundaries/segment-imports.mjs';
import {
  RULE_ID as SLICE_PUBLIC_API_ID,
  slicePublicApi,
} from './slice-boundaries/slice-public-api.mjs';
import { RULE_ID as SLICE_SEGMENTS_ID, sliceSegments } from './slice-boundaries/slice-segments.mjs';
import { noEffector, RULE_ID as NO_EFFECTOR_ID } from './state-boundaries/no-effector.mjs';
import { RULE_ID as SEGMENT_STORE_ID, segmentStore } from './state-boundaries/segment-store.mjs';
import {
  noDirectCreateContext,
  RULE_ID as NO_DIRECT_CREATE_CONTEXT_ID,
} from './strict-context/no-direct-create-context.mjs';
import {
  noStateNoTransport,
  RULE_ID as NO_STATE_NO_TRANSPORT_ID,
} from './surfaces-boundaries/no-state-no-transport.mjs';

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
  { id: NO_CROSS_SLICE_IMPORT_ID, kind: CHECK_KIND.LINT, rule: noCrossSliceImport },
  { id: SLICE_PUBLIC_API_ID, kind: CHECK_KIND.LINT, rule: slicePublicApi },
  { id: PRIVATE_ACCESS_ID, kind: CHECK_KIND.LINT, rule: privateAccess },
  { id: SLICE_SEGMENTS_ID, kind: CHECK_KIND.LINT, rule: sliceSegments },
  { id: SEGMENT_DIRECTION_ID, kind: CHECK_KIND.LINT, rule: segmentDirection },
  { id: SEGMENT_IMPORTS_ID, kind: CHECK_KIND.LINT, rule: segmentImports },
  { id: NO_BARREL_FILES_ID, kind: CHECK_KIND.LINT, rule: noBarrelFiles },
  { id: HOOK_REACTIONS_ID, kind: CHECK_KIND.LINT, rule: hookReactions },
  { id: NO_STATE_NO_TRANSPORT_ID, kind: CHECK_KIND.LINT, rule: noStateNoTransport },
  { id: NO_EFFECTOR_ID, kind: CHECK_KIND.LINT, rule: noEffector },
  { id: SEGMENT_STORE_ID, kind: CHECK_KIND.LINT, rule: segmentStore },
  { id: NO_DIRECT_CREATE_CONTEXT_ID, kind: CHECK_KIND.LINT, rule: noDirectCreateContext },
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
  { id: OPENAPI_ENUM_NAME_ID, kind: CHECK_KIND.LINT, rule: openapiEnumName },
  { id: API_PROCESS_ENV_ID, kind: CHECK_KIND.LINT, rule: apiProcessEnv },
  { id: NO_DTO_JSDOC_ID, kind: CHECK_KIND.LINT, rule: noDtoJsdoc },
  { id: COMPONENT_FC_TYPE_ID, kind: CHECK_KIND.LINT, rule: componentFcType },
  { id: NO_ENUM_ID, kind: CHECK_KIND.LINT, rule: noEnum },
  { id: TRANSLATIONS_NAMESPACE_ID, kind: CHECK_KIND.LINT, rule: translationsNamespace },
  { id: DIRECTORY_CASE_ID, kind: CHECK_KIND.LINT, rule: directoryCase },
  { id: PASCAL_CASE_FILE_ID, kind: CHECK_KIND.LINT, rule: pascalCaseFile },
  { id: TEST_FILE_SUFFIX_ID, kind: CHECK_KIND.LINT, rule: testFileSuffix },
  { id: NO_EXPLANATORY_COMMENT_ID, kind: CHECK_KIND.LINT, rule: noExplanatoryComment },
];

export const getLintRuleIdList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind }) => kind === CHECK_KIND.LINT).map(({ id }) => id);

export const getRepoCheckList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind, checkRepo }) => kind === CHECK_KIND.SCRIPT && checkRepo !== undefined);

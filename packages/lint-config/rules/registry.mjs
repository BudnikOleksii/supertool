import { checkConfigFixtureCase, CONFIG_SEVERITY_ID } from '../contour/config-severity.mjs';
import { checkLimitsFixtureCase, LIMITS_ID } from '../contour/limits.mjs';
import { noUnsanctionedDisable, RULE_ID } from './contour/no-unsanctioned-disable.mjs';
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
  layerDirection,
  RULE_ID as LAYER_DIRECTION_ID,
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
  { id: CONFIG_SEVERITY_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkConfigFixtureCase },
  { id: LIMITS_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkLimitsFixtureCase },
  { id: LAYER_DIRECTION_ID, kind: CHECK_KIND.LINT, rule: layerDirection },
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
];

export const getLintRuleIdList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind }) => kind === CHECK_KIND.LINT).map(({ id }) => id);

export const getRepoCheckList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind, checkRepo }) => kind === CHECK_KIND.SCRIPT && checkRepo !== undefined);

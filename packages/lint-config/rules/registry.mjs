import { checkConfigFixtureCase, CONFIG_SEVERITY_ID } from '../contour/config-severity.mjs';
import { checkLimitsFixtureCase, LIMITS_ID } from '../contour/limits.mjs';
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

export const CHECK_KIND = {
  LINT: 'lint',
  SCRIPT: 'script',
};

export const CHECK_LIST = [
  { id: RULE_ID, kind: CHECK_KIND.LINT, rule: noUnsanctionedDisable },
  { id: CONFIG_SEVERITY_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkConfigFixtureCase },
  { id: LIMITS_ID, kind: CHECK_KIND.SCRIPT, checkFixtureCase: checkLimitsFixtureCase },
  { id: API_LAYER_DIRECTION_ID, kind: CHECK_KIND.LINT, rule: layerDirection },
  { id: MODULE_ISOLATION_ID, kind: CHECK_KIND.LINT, rule: moduleIsolation },
  { id: EXPLICIT_INJECT_ID, kind: CHECK_KIND.LINT, rule: explicitInject },
  { id: MONEY_STRING_ID, kind: CHECK_KIND.LINT, rule: moneyString },
  { id: SHARED_IMPORTS_ID, kind: CHECK_KIND.LINT, rule: sharedImports },
];

export const getLintRuleIdList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind }) => kind === CHECK_KIND.LINT).map(({ id }) => id);

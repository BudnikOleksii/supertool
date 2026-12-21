import { checkConfigFixtureCase, CONFIG_SEVERITY_ID } from '../contour/config-severity.mjs';
import { checkLimitsFixtureCase, LIMITS_ID } from '../contour/limits.mjs';
import { noUnsanctionedDisable, RULE_ID } from './contour/no-unsanctioned-disable.mjs';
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
];

export const getLintRuleIdList = (checkList = CHECK_LIST) =>
  checkList.filter(({ kind }) => kind === CHECK_KIND.LINT).map(({ id }) => id);

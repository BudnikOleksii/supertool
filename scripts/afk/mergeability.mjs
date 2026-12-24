import { COUNT_STEP } from './constants.mjs';

export const MERGEABILITY = {
  MERGEABLE: 'mergeable',
  CONFLICTING: 'conflicting',
  UNKNOWN: 'unknown',
};

export const MERGEABILITY_REREAD_COUNT = 3;
export const MERGEABILITY_REREAD_MS = 3000;

const OPEN_STATE = 'open';

/*
 * REST `mergeable`: `false` is `CONFLICTING` in `gh pr view --json mergeable`, and `null` means
 * that GitHub still computes it. A PR blocked by a rule or a red check is `true`.
 */
export const getMergeability = (pull) => {
  if (pull.mergeable === true) {
    return MERGEABILITY.MERGEABLE;
  }

  return pull.mergeable === false ? MERGEABILITY.CONFLICTING : MERGEABILITY.UNKNOWN;
};

// The read itself starts the computation on GitHub, so a short reread nearly always settles it.
// GitHub does not compute it for a closed PR.
export const rereadUntilMergeabilityKnown = async ({ gh, sleep }, { pull }) => {
  let current = pull;

  for (let reread = 0; reread < MERGEABILITY_REREAD_COUNT; reread += COUNT_STEP) {
    if (current.state !== OPEN_STATE || getMergeability(current) !== MERGEABILITY.UNKNOWN) {
      return current;
    }

    await sleep(MERGEABILITY_REREAD_MS);
    current = await gh.getPull(pull.number);
  }

  return current;
};

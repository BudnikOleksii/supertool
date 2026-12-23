import { describe, expect, it, vi } from 'vitest';

import {
  getMergeability,
  MERGEABILITY,
  MERGEABILITY_REREAD_COUNT,
  MERGEABILITY_REREAD_MS,
  rereadUntilMergeabilityKnown,
} from './mergeability.mjs';
import { createTestContext } from './testing/fixtures.mjs';

const seedAndReread = async (fieldMap) => {
  const ctx = { ...createTestContext(), sleep: vi.fn(async () => {}) };
  const number = ctx.gh.seedPull(fieldMap);
  const pull = await rereadUntilMergeabilityKnown(ctx, { pull: await ctx.gh.getPull(number) });

  return { mergeability: getMergeability(pull), sleep: ctx.sleep };
};

describe('getMergeability', () => {
  it.each([
    [true, MERGEABILITY.MERGEABLE],
    [false, MERGEABILITY.CONFLICTING],
    [null, MERGEABILITY.UNKNOWN],
    [undefined, MERGEABILITY.UNKNOWN],
  ])('reads mergeable=%s as %s', (mergeable, expected) => {
    expect(getMergeability({ mergeable })).toBe(expected);
  });
});

describe('rereadUntilMergeabilityKnown', () => {
  it.each([true, false])('does not wait when GitHub already answered %s', async (mergeable) => {
    const { sleep } = await seedAndReread({ mergeableList: [mergeable] });

    expect(sleep).not.toHaveBeenCalled();
  });

  it('rereads until GitHub has computed it', async () => {
    const { mergeability, sleep } = await seedAndReread({ mergeableList: [null, null, false] });

    expect(mergeability).toBe(MERGEABILITY.CONFLICTING);
    expect(sleep.mock.calls).toEqual([[MERGEABILITY_REREAD_MS], [MERGEABILITY_REREAD_MS]]);
  });

  it('gives up after the last reread and stays unknown', async () => {
    const { mergeability, sleep } = await seedAndReread({ mergeableList: [null] });

    expect(mergeability).toBe(MERGEABILITY.UNKNOWN);
    expect(sleep).toHaveBeenCalledTimes(MERGEABILITY_REREAD_COUNT);
  });

  it('does not wait on a closed pull request', async () => {
    const { sleep } = await seedAndReread({ state: 'closed', mergeableList: [null] });

    expect(sleep).not.toHaveBeenCalled();
  });
});

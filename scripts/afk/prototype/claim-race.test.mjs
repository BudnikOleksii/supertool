import { describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from '../cli.mjs';
import { createTestConfig } from '../testing/fixtures.mjs';
import {
  createFakeRaceSetup,
  createRaceConfig,
  createRandom,
  main,
  runClaimRace,
} from './claim-race.mjs';

const INSTANCE_COUNT = 3;
const TRIAL_COUNT = 50;
const TAKEOVER_COUNT = 5;
const SEED_LIST = [1, 7, 20_261_220];
const LAG_TRIAL_COUNT = 5;
const READ_LAG_MS = 40;
const INSTANT_SLEEP_DIVISOR = 1_000_000;
const RACE_TIMEOUT_MS = 60_000;
const FAST_SLEEP_DIVISOR = 500;
const FAST_MAX_LATENCY_MS = 3;

const createRaceRun = ({ seed, readLagMs, sleepDivisor = FAST_SLEEP_DIVISOR }) => {
  const config = createRaceConfig(createTestConfig(), INSTANCE_COUNT);
  const setup = createFakeRaceSetup({
    config,
    seed,
    readLagMs,
    sleepDivisor,
    maxLatencyMs: FAST_MAX_LATENCY_MS,
  });

  return { config, setup };
};

describe('createRandom', () => {
  it('is deterministic for a seed and stays inside [0, 1)', () => {
    const first = createRandom(42);
    const second = createRandom(42);
    const valueList = Array.from({ length: 100 }, () => first());

    expect(valueList).toEqual(Array.from({ length: 100 }, () => second()));
    expect(valueList.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe('claim race against the in-memory gh with random delays', () => {
  it.each(SEED_LIST)(
    'has one winner in 50 three-way races and continues 5 takeovers (seed %i)',
    async (seed) => {
      const { setup } = createRaceRun({ seed });
      const result = await runClaimRace({
        createCtx: setup.createCtx,
        number: setup.number,
        instanceCount: INSTANCE_COUNT,
        trialCount: TRIAL_COUNT,
        takeoverCount: TAKEOVER_COUNT,
      });

      expect(result).toMatchObject({
        ok: true,
        trialCount: TRIAL_COUNT,
        singleWinnerCount: TRIAL_COUNT,
        doubleClaimCount: 0,
        orphanCommentCount: 0,
        takeoverCount: TAKEOVER_COUNT,
        takeoverContinuedCount: TAKEOVER_COUNT,
        result: 'pass',
      });
      expect(result.takeoverTrialList.every((trial) => trial.resumedPhase === 'implement')).toBe(
        true,
      );
      expect(setup.fakeGh.listStoredComments(setup.number)).toEqual([]);
      expect(setup.fakeGh.getLabelNameList(setup.number)).toEqual([]);
    },
    RACE_TIMEOUT_MS,
  );

  it(
    'exercises both tie-break paths: created_at order and the lower comment id',
    async () => {
      const { setup } = createRaceRun({ seed: 3 });
      const result = await runClaimRace({
        createCtx: setup.createCtx,
        number: setup.number,
        instanceCount: INSTANCE_COUNT,
        trialCount: TRIAL_COUNT,
        takeoverCount: 0,
      });
      const loserReasonList = result.raceTrialList.flatMap((trial) => trial.loserReasonList);

      expect(loserReasonList).toHaveLength(TRIAL_COUNT * (INSTANCE_COUNT - 1));
      expect(loserReasonList).toContain('lost');
    },
    RACE_TIMEOUT_MS,
  );

  it(
    'detects double claims when reads lag behind writes for longer than the re-read wait',
    async () => {
      const { setup } = createRaceRun({
        seed: 5,
        readLagMs: READ_LAG_MS,
        sleepDivisor: INSTANT_SLEEP_DIVISOR,
      });
      const result = await runClaimRace({
        createCtx: setup.createCtx,
        number: setup.number,
        instanceCount: INSTANCE_COUNT,
        trialCount: LAG_TRIAL_COUNT,
        takeoverCount: 0,
      });

      expect(result.ok).toBe(false);
      expect(result.result).toBe('fail');
      expect(result.doubleClaimCount).toBeGreaterThan(0);
    },
    RACE_TIMEOUT_MS,
  );
});

describe('claim-race.mjs command line', () => {
  it('refuses a live run without --confirm-live', async () => {
    const { output, exitCode } = await runMain(main, ['--issue', '1']);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toContain('--confirm-live');
  });
});

import { describe, expect, it } from 'vitest';

import { JOB, JOB_LIST } from './changed-areas.mjs';
import { DECISION_JOB, getAggregateVerdict, main } from './ci-ok.mjs';

const prepareNeeds = ({ switchedOffJobList = [], resultMap = {}, decisionResult = 'success' }) => ({
  [DECISION_JOB]: {
    result: decisionResult,
    outputs: Object.fromEntries(
      JOB_LIST.map((job) => [job, String(!switchedOffJobList.includes(job))]),
    ),
  },
  ...Object.fromEntries(
    JOB_LIST.map((job) => {
      const fallback = switchedOffJobList.includes(job) ? 'skipped' : 'success';

      return [job, { result: resultMap[job] ?? fallback, outputs: {} }];
    }),
  ),
});

const DOCS_ONLY_SWITCHED_OFF_JOB_LIST = JOB_LIST.filter(
  (job) => ![JOB.FMT_CHECK, JOB.AI_SETUP].includes(job),
);

describe('getAggregateVerdict', () => {
  it('passes when every job ran and passed', () => {
    expect(getAggregateVerdict(prepareNeeds({})).ok).toBe(true);
  });

  it('passes when the jobs a docs-only change does not need were skipped on purpose', () => {
    const actual = getAggregateVerdict(
      prepareNeeds({ switchedOffJobList: DOCS_ONLY_SWITCHED_OFF_JOB_LIST }),
    );

    expect(actual.ok).toBe(true);
  });

  it.each(['failure', 'cancelled'])('fails when a needed job ended as %s', (result) => {
    const actual = getAggregateVerdict(prepareNeeds({ resultMap: { [JOB.TEST]: result } }));

    expect(actual.ok).toBe(false);
    expect(actual.verdictList.filter((verdict) => !verdict.ok).map(({ job }) => job)).toEqual([
      JOB.TEST,
    ]);
  });

  it.each(['failure', 'cancelled', 'skipped'])(
    'fails when the architecture contour ended as %s',
    (result) => {
      const actual = getAggregateVerdict(
        prepareNeeds({ resultMap: { [JOB.ARCH_CONTOUR]: result } }),
      );

      expect(actual.ok).toBe(false);
      expect(actual.verdictList.filter((verdict) => !verdict.ok).map(({ job }) => job)).toEqual([
        JOB.ARCH_CONTOUR,
      ]);
    },
  );

  it('fails when the architecture contour is missing from the needs context', () => {
    const needs = prepareNeeds({});
    delete needs[JOB.ARCH_CONTOUR];

    expect(getAggregateVerdict(needs).ok).toBe(false);
  });

  it('fails when a needed job was skipped although change detection wanted it', () => {
    const actual = getAggregateVerdict(prepareNeeds({ resultMap: { [JOB.BUILD]: 'skipped' } }));

    expect(actual.ok).toBe(false);
  });

  it.each(['failure', 'cancelled', 'skipped'])(
    'fails when change detection itself ended as %s, even if every other job was skipped',
    (decisionResult) => {
      const actual = getAggregateVerdict(
        prepareNeeds({ decisionResult, switchedOffJobList: DOCS_ONLY_SWITCHED_OFF_JOB_LIST }),
      );

      expect(actual.ok).toBe(false);
    },
  );

  it('does not trust switched-off outputs of a failed change detection', () => {
    const needs = prepareNeeds({ switchedOffJobList: [JOB.E2E] });
    needs[DECISION_JOB].result = 'failure';

    const actual = getAggregateVerdict(needs);

    expect(actual.verdictList.find(({ job }) => job === JOB.E2E).ok).toBe(false);
  });

  it('fails when a job is missing from the needs context', () => {
    const needs = prepareNeeds({});
    delete needs[JOB.LINT];

    expect(getAggregateVerdict(needs).ok).toBe(false);
  });

  it('fails when change detection produced no outputs and a job was skipped', () => {
    const needs = prepareNeeds({ resultMap: { [JOB.E2E]: 'skipped' } });
    needs[DECISION_JOB].outputs = {};

    expect(getAggregateVerdict(needs).ok).toBe(false);
  });
});

describe('getAggregateVerdict for ai-setup', () => {
  it.each(['failure', 'cancelled', 'skipped'])('fails when ai-setup ended as %s', (result) => {
    const actual = getAggregateVerdict(prepareNeeds({ resultMap: { [JOB.AI_SETUP]: result } }));

    expect(actual.ok).toBe(false);
    expect(actual.verdictList.filter((verdict) => !verdict.ok).map(({ job }) => job)).toEqual([
      JOB.AI_SETUP,
    ]);
  });

  it('fails when ai-setup is missing from the needs context', () => {
    const needs = prepareNeeds({});
    delete needs[JOB.AI_SETUP];

    expect(getAggregateVerdict(needs).ok).toBe(false);
  });
});

describe('main', () => {
  it('returns 0 for a green run and 1 for a red one', () => {
    const greenNeedsJson = JSON.stringify(prepareNeeds({}));
    const redNeedsJson = JSON.stringify(prepareNeeds({ resultMap: { [JOB.LINT]: 'failure' } }));

    expect(main(greenNeedsJson)).toBe(0);
    expect(main(redNeedsJson)).toBe(1);
  });

  it('returns 1 when the needs context is missing or broken', () => {
    expect(main(undefined)).toBe(1);
    expect(main('{not json')).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';

import { bootstrapLabels, LABEL_ACTION, main, planLabelList } from './bootstrap-labels.mjs';
import { EXIT_CODE, runMain } from './cli.mjs';
import { createTestContext } from './testing/fixtures.mjs';

const LABEL_COUNT = 15;

describe('planLabelList', () => {
  it('plans a create for every configured label on an empty repository', () => {
    const { config } = createTestContext();
    const planList = planLabelList(config, []);

    expect(planList).toHaveLength(LABEL_COUNT);
    expect(planList.every((plan) => plan.action === LABEL_ACTION.CREATE)).toBe(true);
    expect(planList.find((plan) => plan.labelKey === 'needsHuman').wanted).toEqual({
      name: 'needs human',
      ...config.labelDetails.needsHuman,
    });
  });

  it('plans an update when colour, description or letter case differ', () => {
    const { config } = createTestContext();
    const planList = planLabelList(config, [
      { name: 'bug', color: 'D73A4A', description: "Something isn't working" },
      {
        name: 'prd',
        color: config.labelDetails.prd.color,
        description: config.labelDetails.prd.description,
      },
      {
        name: 'story',
        color: config.labelDetails.story.color,
        description: config.labelDetails.story.description,
      },
    ]);
    const planByKey = Object.fromEntries(planList.map((plan) => [plan.labelKey, plan]));

    expect(planByKey.bug).toMatchObject({
      action: LABEL_ACTION.UPDATE,
      current: { name: 'bug', color: 'd73a4a', description: "Something isn't working" },
    });
    expect(planByKey.prd).toMatchObject({ action: LABEL_ACTION.UPDATE, current: { name: 'prd' } });
    expect(planByKey.story.action).toBe(LABEL_ACTION.UNCHANGED);
  });
});

describe('bootstrapLabels', () => {
  it('creates and updates, never deletes, and changes nothing on the second run', async () => {
    const ctx = createTestContext();

    ctx.gh.store.repoLabelList.push(
      { name: 'bug', color: 'd73a4a', description: "Something isn't working" },
      { name: 'documentation', color: '0075ca', description: 'Docs' },
    );

    const first = await bootstrapLabels(ctx);

    expect(first).toMatchObject({
      createdCount: LABEL_COUNT - 1,
      updatedCount: 1,
      unchangedCount: 0,
    });
    expect(ctx.gh.store.repoLabelList).toHaveLength(LABEL_COUNT + 1);
    expect(ctx.gh.store.repoLabelList.map((label) => label.name)).toContain('documentation');

    const writeCount = ctx.gh.store.writeList.length;
    const second = await bootstrapLabels(ctx);

    expect(second).toMatchObject({ createdCount: 0, updatedCount: 0, unchangedCount: LABEL_COUNT });
    expect(ctx.gh.store.writeList).toHaveLength(writeCount);
  });
});

describe('bootstrap-labels.mjs command line', () => {
  it('prints what it would create and update in dry-run mode and writes nothing', async () => {
    const ctx = createTestContext();

    ctx.gh.store.repoLabelList.push({ name: 'bug', color: 'd73a4a', description: 'old' });

    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => ({ ...ctx, gh: ctx.gh.asDryRun() })),
      ['--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({ dryRun: true, createdCount: LABEL_COUNT - 1, updatedCount: 1 });
    expect(output.plannedCallList).toHaveLength(LABEL_COUNT);
    expect(output.plannedCallList.filter((planned) => planned.call === 'updateLabel')).toEqual([
      { call: 'updateLabel', argList: ['bug', { name: 'bug', ...ctx.config.labelDetails.bug }] },
    ]);
    expect(ctx.gh.store.repoLabelList).toHaveLength(1);
  });
});

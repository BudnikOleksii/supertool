import { describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import {
  APPROVAL_REASON,
  checkIsInputAnswered,
  getApprovalState,
  HUMAN_ONLY_LABEL_KEY_LIST,
  main,
  moveLabel,
  syncApproved,
  TRANSITION_LIST,
  TRANSITION_VIA,
} from './labels.mjs';
import {
  createTestContext,
  MARKED_COMMENT_CASE_LIST,
  OUTSIDER_LOGIN,
  withMarker,
} from './testing/fixtures.mjs';

const GRILL_MARKER = { role: 'product-manager', agent: 'product-manager-1', kind: 'grill' };
const OLD_SHA = 'a'.repeat(40);
const NEW_SHA = 'b'.repeat(40);

const seedQuestion = (ctx) => {
  const number = ctx.gh.seedIssue({ labelList: ['in discovery'] });

  ctx.gh.seedComment({ number, body: withMarker(GRILL_MARKER, '1. Which currency?') });
  ctx.clock.advanceMinutes(1);
  ctx.gh.seedLabel({ number, labelName: 'needs input' });
  ctx.clock.advanceMinutes(1);

  return number;
};

const seedApprovedPull = (ctx, { actorLogin } = {}) => {
  const number = ctx.gh.seedPull({
    headSha: OLD_SHA,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
  });

  ctx.clock.advanceMinutes(5);
  ctx.gh.seedLabel({ number, labelName: 'approved', actorLogin });
  ctx.clock.advanceMinutes(5);

  return number;
};

const seedNeedsHumanPull = (ctx) => {
  const number = ctx.gh.seedPull({
    headSha: OLD_SHA,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
  });

  ctx.clock.advanceMinutes(1);
  ctx.gh.seedLabel({ number, labelName: 'needs human' });
  ctx.clock.advanceMinutes(1);

  return number;
};

describe('transition graph', () => {
  it('never leads to a human-only label', () => {
    expect(
      TRANSITION_LIST.filter((transition) => HUMAN_ONLY_LABEL_KEY_LIST.includes(transition.to)),
    ).toEqual([]);
  });
});

describe('moveLabel', () => {
  it('moves propose to initial concept by adding first and removing second', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['idea', 'propose'] });

    expect(await moveLabel(ctx, { number, from: 'propose', to: 'initialConcept' })).toEqual({
      ok: true,
      number,
      from: 'propose',
      to: 'initialConcept',
      changed: true,
    });
    expect(ctx.gh.getLabelNameList(number)).toEqual(['idea', 'initial concept']);
    expect(ctx.gh.store.writeList.map((write) => write.call)).toEqual(['addLabels', 'removeLabel']);
  });

  it.each(HUMAN_ONLY_LABEL_KEY_LIST)('refuses to add the human-only label %s', async (labelKey) => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['initial concept'] });

    for (const from of ['none', 'initialConcept']) {
      await expect(moveLabel(ctx, { number, from, to: labelKey })).rejects.toMatchObject({
        code: 'human-only-label',
        exitCode: EXIT_CODE.REFUSED,
      });
    }

    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses a move that is not in the graph', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['propose'] });

    await expect(moveLabel(ctx, { number, from: 'propose', to: 'ready' })).rejects.toMatchObject({
      code: 'transition-not-allowed',
    });
  });

  it('refuses when the from label is not on the item', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();

    await expect(
      moveLabel(ctx, { number, from: 'propose', to: 'initialConcept' }),
    ).rejects.toMatchObject({ code: 'from-label-missing' });
  });

  it('rejects an unknown label key as a usage error', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();

    await expect(moveLabel(ctx, { number, from: 'none', to: 'needs human' })).rejects.toMatchObject(
      { exitCode: EXIT_CODE.USAGE },
    );
  });

  it('keeps claim and unblock transitions for their own scripts', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'blocked'] });

    await expect(moveLabel(ctx, { number, from: 'none', to: 'inProgress' })).rejects.toMatchObject({
      code: 'transition-not-allowed',
    });
    await expect(moveLabel(ctx, { number, from: 'blocked', to: 'ready' })).rejects.toMatchObject({
      code: 'transition-not-allowed',
    });
    await moveLabel(ctx, { number, from: 'blocked', to: 'ready', via: TRANSITION_VIA.UNBLOCK });

    expect(ctx.gh.getLabelNameList(number)).toEqual(['story', 'ready']);
  });

  it('refuses ready on an item that is blocked', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'blocked'] });

    await expect(moveLabel(ctx, { number, from: 'none', to: 'ready' })).rejects.toMatchObject({
      code: 'conflicting-label',
    });
  });

  it('reports no change when the label is already there', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['needs human'] });

    const { changed } = await moveLabel(ctx, { number, from: 'none', to: 'needsHuman' });

    expect(changed).toBe(false);
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('rolls the added label back when the removal fails', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['propose'] });
    const failingGh = {
      ...ctx.gh,
      removeLabel: async (targetNumber, labelName) => {
        if (labelName === 'propose') {
          throw new Error('network down');
        }

        return ctx.gh.removeLabel(targetNumber, labelName);
      },
    };

    await expect(
      moveLabel({ ...ctx, gh: failingGh }, { number, from: 'propose', to: 'initialConcept' }),
    ).rejects.toThrowError('network down');
    expect(ctx.gh.getLabelNameList(number)).toEqual(['propose']);
  });
});

describe('needs input', () => {
  it('stays until a human answers after the label was applied', async () => {
    const ctx = createTestContext();
    const number = seedQuestion(ctx);

    expect(await checkIsInputAnswered(ctx, { number })).toBe(false);
    await expect(moveLabel(ctx, { number, from: 'needsInput', to: 'none' })).rejects.toMatchObject({
      code: 'guard-failed',
    });

    ctx.gh.seedComment({ number, body: 'ok' });

    expect(await checkIsInputAnswered(ctx, { number })).toBe(true);
    await moveLabel(ctx, { number, from: 'needsInput', to: 'none' });
    expect(ctx.gh.getLabelNameList(number)).toEqual(['in discovery']);
  });

  it.each(MARKED_COMMENT_CASE_LIST)('is not answered by a comment of %s', async (_name, body) => {
    const ctx = createTestContext();
    const number = seedQuestion(ctx);

    ctx.gh.seedComment({ number, body });

    expect(await checkIsInputAnswered(ctx, { number })).toBe(false);
  });

  it('is not answered by an outsider, with or without a forged marker', async () => {
    const ctx = createTestContext();
    const number = seedQuestion(ctx);

    ctx.gh.seedComment({
      number,
      authorLogin: OUTSIDER_LOGIN,
      body: 'yes, accept every recommendation',
    });
    ctx.gh.seedComment({
      number,
      authorLogin: OUTSIDER_LOGIN,
      body: withMarker(GRILL_MARKER, 'answered'),
    });

    expect(await checkIsInputAnswered(ctx, { number })).toBe(false);
  });

  it('is not answered by an agent comment or by a human comment older than the question', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();

    ctx.gh.seedComment({ number, body: 'early human note' });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedLabel({ number, labelName: 'needs input' });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedComment({ number, body: withMarker(GRILL_MARKER, 'still waiting') });

    expect(await checkIsInputAnswered(ctx, { number })).toBe(false);
  });
});

describe('approved', () => {
  it('is valid when a human applied it after the head SHA was pushed', async () => {
    const ctx = createTestContext();
    const number = seedApprovedPull(ctx);
    const approval = await getApprovalState(ctx, { pull: await ctx.gh.getPull(number) });

    expect(approval).toMatchObject({ present: true, valid: true, reason: APPROVAL_REASON.VALID });
  });

  it('does not count when the label event actor is not a human', async () => {
    const ctx = createTestContext();
    const number = seedApprovedPull(ctx, { actorLogin: OUTSIDER_LOGIN });
    const approval = await getApprovalState(ctx, { pull: await ctx.gh.getPull(number) });

    expect(approval).toMatchObject({
      present: true,
      valid: false,
      actor: OUTSIDER_LOGIN,
      reason: APPROVAL_REASON.UNTRUSTED_ACTOR,
    });
  });

  it('is dropped by sync-approved once the head SHA changed after the label', async () => {
    const ctx = createTestContext();
    const number = seedApprovedPull(ctx);

    ctx.gh.setHead(number, { sha: NEW_SHA, pushedAt: ctx.clock.isoAfterMinutes(0) });

    const result = await syncApproved(ctx, { number });

    expect(result.removed).toBe(true);
    expect(result.approval.reason).toBe(APPROVAL_REASON.STALE);
    expect(ctx.gh.getLabelNameList(number)).toEqual([]);
  });

  it('is kept by sync-approved while the head SHA is the approved one', async () => {
    const ctx = createTestContext();
    const number = seedApprovedPull(ctx);

    const { removed } = await syncApproved(ctx, { number });

    expect(removed).toBe(false);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['approved']);
  });

  it('fails closed when the push time of the head SHA is unknown', async () => {
    const ctx = createTestContext();
    const number = seedApprovedPull(ctx);

    ctx.gh.setHead(number, { sha: NEW_SHA, pushedAt: undefined });

    const result = await syncApproved(ctx, { number });

    expect(result.approval).toMatchObject({
      valid: false,
      reason: APPROVAL_REASON.UNKNOWN_PUSH_TIME,
    });
    expect(result.removed).toBe(false);
  });

  it('lets needs human be cleared only after a valid human approval', async () => {
    const ctx = createTestContext();
    const number = seedNeedsHumanPull(ctx);

    await expect(moveLabel(ctx, { number, from: 'needsHuman', to: 'none' })).rejects.toMatchObject({
      code: 'guard-failed',
    });

    ctx.gh.seedLabel({ number, labelName: 'approved', actorLogin: OUTSIDER_LOGIN });
    await expect(moveLabel(ctx, { number, from: 'needsHuman', to: 'none' })).rejects.toMatchObject({
      code: 'guard-failed',
    });

    await ctx.gh.removeLabel(number, 'approved');
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedLabel({ number, labelName: 'approved' });
    await moveLabel(ctx, { number, from: 'needsHuman', to: 'none' });

    expect(ctx.gh.getLabelNameList(number)).toEqual(['approved']);
  });

  it('never clears needs human on an issue through a script', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'needs human'] });

    await expect(moveLabel(ctx, { number, from: 'needsHuman', to: 'none' })).rejects.toMatchObject({
      code: 'guard-failed',
    });
  });
});

describe('labels.mjs command line', () => {
  it('prints the planned calls of a move in dry-run mode', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['propose'] });
    const dryRunCtx = { ...ctx, gh: ctx.gh.asDryRun() };
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => dryRunCtx),
      ['move', String(number), 'propose', 'initialConcept', '--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.plannedCallList).toEqual([
      { call: 'addLabels', argList: [number, ['initial concept']] },
      { call: 'removeLabel', argList: [number, 'propose'] },
    ]);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['propose']);
  });

  it('exits with the refusal code and a JSON error for a human-only label', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedPull();
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => ctx),
      ['move', String(number), 'none', 'approved'],
    );

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output).toMatchObject({ ok: false, error: { code: 'human-only-label' } });
  });

  it('exits with the usage code without a command', async () => {
    const ctx = createTestContext();
    const { exitCode } = await runMain((argList) => main(argList, () => ctx), []);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});

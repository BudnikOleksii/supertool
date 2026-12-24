import { describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { main as runCommentMain } from './comment.mjs';
import { evaluateGates, evaluateVerdictGates, GATE_STATUS, WAITING_ON } from './gates.mjs';
import { parseMarker } from './markers.mjs';
import { getQueue, SKIP_REASON } from './queue.mjs';
import { REDACTED } from './redact.mjs';
import { getReviewState, MAX_REVIEW_BODY_LENGTH, REVIEW_REFUSAL, REVIEW_STATE } from './review.mjs';
import { createTestContext, OUTSIDER_LOGIN, withMarker } from './testing/fixtures.mjs';

const HEAD_SHA = 'e'.repeat(40);
const NEXT_SHA = 'f'.repeat(40);
const ROLE = 'code-reviewer';
const AGENT = 'code-reviewer-1';
const REQUIRED_CHECK_LIST = ['ci-ok'];
const GITHUB_TOKEN = `ghp_${'a1B2'.repeat(9)}`;
const PASS_BODY = '## Code review: pass\n\nNo must-fix findings.';
const CHANGES_BODY =
  '## Code review: changes requested\n\n1. `apps/api/src/a.ts:3` amount is a number.';
const PASS = { verdict: 'pass', mustfix: '0', body: PASS_BODY };
const CHANGES = { verdict: 'changes', mustfix: '1', body: CHANGES_BODY };

const createPostArgList = (number, fieldMap = {}) => {
  const { agent, sha, verdict, mustfix, body, extraArgList } = {
    agent: AGENT,
    sha: HEAD_SHA,
    extraArgList: [],
    ...PASS,
    ...fieldMap,
  };
  const setList = [
    ['sha', sha],
    ['verdict', verdict],
    ['mustfix', mustfix],
  ].filter(([, value]) => value !== undefined);

  return [
    'post',
    String(number),
    '--agent',
    agent,
    '--kind',
    'review',
    ...setList.flatMap(([key, value]) => ['--set', `${key}=${value}`]),
    '--body',
    body,
    ...extraArgList,
  ];
};

const postVerdict = (ctx, number, fieldMap) =>
  runMain((argList) => runCommentMain(argList, () => ctx), createPostArgList(number, fieldMap));

const seedGreenPull = (ctx, pullFieldMap = {}) => {
  const number = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
    ...pullFieldMap,
  });

  ctx.gh.store.requiredCheckList = REQUIRED_CHECK_LIST;

  for (const sha of [HEAD_SHA, NEXT_SHA]) {
    ctx.gh.store.checkRunMap.set(sha, [
      { name: 'ci-ok', status: 'completed', conclusion: 'success' },
    ]);
  }

  ctx.clock.advanceMinutes(10);

  return number;
};

const pushNewHead = (ctx, number) => {
  ctx.clock.advanceMinutes(5);
  ctx.gh.setHead(number, { sha: NEXT_SHA, pushedAt: ctx.clock.isoAfterMinutes(0) });
  ctx.clock.advanceMinutes(5);
};

const readVerdictGateList = async (ctx, number) => {
  const pull = await ctx.gh.getPull(number);

  return evaluateVerdictGates({
    commentList: await ctx.gh.listComments(number),
    config: ctx.config,
    headSha: pull.head.sha,
    reviewerRole: ROLE,
  });
};

const getGate = (result, name) => result.gateList.find((gate) => gate.gate === name);

const getGateResult = async (ctx, number) => {
  const { result } = await evaluateGates(ctx, { number });

  return result;
};

const createPullScene = (pullFieldMap) => {
  const ctx = createTestContext();

  return { ctx, number: seedGreenPull(ctx, pullFieldMap) };
};

const createStaleVerdictScene = async () => {
  const { ctx, number } = createPullScene();

  await postVerdict(ctx, number);
  pushNewHead(ctx, number);

  return { ctx, number };
};

const getReviewQueue = (ctx) => getQueue(ctx, { role: ROLE, agent: AGENT });

const getReviewItem = async (ctx) => {
  const { item } = await getReviewQueue(ctx);

  return item;
};

const getSkippedList = async (ctx, role) => {
  const { skippedList } = await getQueue(ctx, { role, agent: `${role}-1` });

  return skippedList;
};

describe('comment.mjs post --kind review', () => {
  it('posts one comment whose first line is the review marker bound to the head SHA', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const marker = `<!-- afk:role=code-reviewer agent=code-reviewer-1 kind=review sha=${HEAD_SHA} verdict=pass mustfix=0 -->`;
    const { output, exitCode } = await postVerdict(ctx, number);
    const [stored] = ctx.gh.listStoredComments(number);

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toEqual({
      ok: true,
      command: 'post',
      commentId: stored.id,
      redactionCount: 0,
      review: {
        pr: number,
        headSha: HEAD_SHA,
        verdict: 'pass',
        mustfix: 0,
        marker,
        previousReview: null,
      },
    });
    expect(stored.body).toBe(`${marker}\n${PASS_BODY}`);
    expect(parseMarker(stored.body)).toEqual({
      role: ROLE,
      agent: AGENT,
      kind: 'review',
      sha: HEAD_SHA,
      verdict: 'pass',
      mustfix: '0',
    });
    expect(ctx.gh.store.writeList.map((write) => write.call)).toEqual(['createComment']);
  });

  it('prints the marker and the body it would post in dry-run mode and writes nothing', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const marker = `<!-- afk:role=code-reviewer agent=code-reviewer-1 kind=review sha=${HEAD_SHA} verdict=changes mustfix=1 -->`;
    const { output, exitCode } = await postVerdict({ ...ctx, gh: ctx.gh.asDryRun() }, number, {
      ...CHANGES,
      extraArgList: ['--dry-run'],
    });

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({
      ok: true,
      dryRun: true,
      review: { pr: number, headSha: HEAD_SHA, verdict: 'changes', mustfix: 1, marker },
      plannedCallList: [{ call: 'createComment', argList: [number, `${marker}\n${CHANGES_BODY}`] }],
    });
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('redacts secrets quoted from the diff', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const { output } = await postVerdict(ctx, number, {
      ...CHANGES,
      body: `Must-fix: committed token ${GITHUB_TOKEN}`,
    });
    const [stored] = ctx.gh.listStoredComments(number);

    expect(output.redactionCount).toBe(1);
    expect(stored.body).toContain(`committed token ${REDACTED}`);
    expect(stored.body).not.toContain(GITHUB_TOKEN);
  });

  it.each([
    ['a missing SHA', { sha: undefined }],
    ['a short SHA', { sha: HEAD_SHA.slice(0, 7) }],
    ['a missing verdict', { verdict: undefined }],
    ['an unknown verdict', { verdict: 'approve' }],
    ['a missing must-fix count', { mustfix: undefined }],
    ['a negative must-fix count', { mustfix: '-1' }],
    ['a must-fix count that is not a number', { mustfix: 'two' }],
    ['pass with must-fix findings', { verdict: 'pass', mustfix: '1' }],
    ['changes without a must-fix finding', { verdict: 'changes', mustfix: '0' }],
    ['an empty body', { body: ' \n' }],
    ['a body over the limit', { body: 'x'.repeat(MAX_REVIEW_BODY_LENGTH + 1) }],
  ])('rejects %s as a usage error and posts nothing', async (_name, fieldMap) => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const { exitCode } = await postVerdict(ctx, number, fieldMap);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('refuses a verdict for a SHA that is no longer the head', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    pushNewHead(ctx, number);

    const { output, exitCode } = await postVerdict(ctx, number);

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error).toMatchObject({
      code: REVIEW_REFUSAL.HEAD_MOVED,
      details: { headSha: NEXT_SHA, reviewedSha: HEAD_SHA },
    });
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('refuses a second verdict for the same head SHA', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    await postVerdict(ctx, number, CHANGES);
    ctx.clock.advanceMinutes(1);

    const { output, exitCode } = await postVerdict(ctx, number);

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REVIEW_REFUSAL.ALREADY_REVIEWED);
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
  });

  it.each([
    ['a pull request opened by an outsider', { authorLogin: OUTSIDER_LOGIN }, 'untrusted-author'],
    ['a fork head', { isFork: true }, 'fork-head'],
    ['a draft', { draft: true }, 'draft'],
    ['a closed pull request', { state: 'closed' }, 'not-open'],
    [
      'a PRD pull request reviewed by the code reviewer',
      { labelList: ['PRD'] },
      'wrong-reviewer-role',
    ],
  ])('refuses %s', async (_name, pullFieldMap, code) => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx, pullFieldMap);
    const { output, exitCode } = await postVerdict(ctx, number);

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(code);
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });
});

describe('comment.mjs post --kind review', () => {
  it('refuses a verdict from a role that is not a reviewer', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const { output, exitCode } = await postVerdict(ctx, number, { agent: 'team-lead-1' });

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REVIEW_REFUSAL.NOT_A_REVIEWER);
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('lets the PRD reviewer post on a PRD pull request', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx, { labelList: ['PRD'] });
    const { exitCode } = await postVerdict(ctx, number, { agent: 'prd-reviewer-1' });

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(parseMarker(ctx.gh.listStoredComments(number)[0].body)).toMatchObject({
      role: 'prd-reviewer',
      sha: HEAD_SHA,
    });
  });

  it('never edits a comment into a verdict', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    await postVerdict(ctx, number, CHANGES);

    const [stored] = ctx.gh.listStoredComments(number);
    const optionList = createPostArgList(number).slice(2);
    const { output, exitCode } = await runMain(
      (argList) => runCommentMain(argList, () => ctx),
      ['edit', String(stored.id), ...optionList],
    );

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REVIEW_REFUSAL.IMMUTABLE);
    expect(ctx.gh.listStoredComments(number)[0].body).toBe(stored.body);
  });

  it('leaves the other comment kinds as they were', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx, { draft: true });
    const { output, exitCode } = await runMain(
      (argList) => runCommentMain(argList, () => ctx),
      [
        'post',
        String(number),
        '--agent',
        AGENT,
        '--kind',
        'report',
        '--body',
        'Denied: git fetch.',
      ],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.review).toBeUndefined();
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
  });
});

describe('the verdict marker and gates.mjs', () => {
  it('a pass verdict for the head SHA passes the verdict and must-fix gates', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);
    const { output } = await postVerdict(ctx, number);
    const detail = {
      reviewerRole: ROLE,
      commentId: output.commentId,
      verdict: 'pass',
      mustfix: '0',
    };

    expect(await readVerdictGateList(ctx, number)).toEqual([
      { gate: 'verdict', status: GATE_STATUS.PASS, detail },
      { gate: 'mustfix', status: GATE_STATUS.PASS, detail },
    ]);
    expect(await getGateResult(ctx, number)).toBe(GATE_STATUS.PASS);
  });

  it('a changes verdict fails both gates and waits on the author', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    await postVerdict(ctx, number, { ...CHANGES, mustfix: '2' });

    const result = await evaluateGates(ctx, { number });

    expect(result.result).toBe(GATE_STATUS.FAIL);
    expect(result.waitingOnList).toEqual([WAITING_ON.AUTHOR]);
    expect(getGate(result, 'verdict')).toMatchObject({
      status: GATE_STATUS.FAIL,
      waitingOn: WAITING_ON.AUTHOR,
      detail: { verdict: 'changes', mustfix: '2' },
    });
    expect(getGate(result, 'mustfix')).toMatchObject({
      status: GATE_STATUS.FAIL,
      waitingOn: WAITING_ON.AUTHOR,
    });
  });

  it('a new push turns the old verdict into pending on the reviewer until the new head is reviewed', async () => {
    const { ctx, number } = await createStaleVerdictScene();
    const stale = await evaluateGates(ctx, { number });

    expect(stale.result).toBe(GATE_STATUS.PENDING);
    expect(stale.waitingOnList).toEqual([WAITING_ON.REVIEWER]);
    expect(getGate(stale, 'verdict')).toMatchObject({
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.REVIEWER,
      detail: { reviewedSha: HEAD_SHA, reason: 'verdict-for-another-sha' },
    });
    expect(getGate(stale, 'mustfix')).toMatchObject({
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.REVIEWER,
    });

    await postVerdict(ctx, number, { ...CHANGES, sha: NEXT_SHA });

    expect(await getGateResult(ctx, number)).toBe(GATE_STATUS.FAIL);
    expect(ctx.gh.listStoredComments(number)).toHaveLength(2);
  });

  it('a pass after a fix push overrides the earlier changes verdict', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    await postVerdict(ctx, number, CHANGES);
    pushNewHead(ctx, number);
    await postVerdict(ctx, number, { sha: NEXT_SHA });

    expect(await getGateResult(ctx, number)).toBe(GATE_STATUS.PASS);
  });
});

describe('the verdict marker and queue.mjs', () => {
  it('takes a reviewed head SHA out of the queue and offers the pull request again after a push', async () => {
    const { ctx, number } = createPullScene();
    const first = await getReviewQueue(ctx);

    expect(first.item).toMatchObject({ number, headSha: HEAD_SHA });
    expect(first.item.previousReview).toBeUndefined();

    const { output } = await postVerdict(ctx, number, CHANGES);
    const reviewed = await getReviewQueue(ctx);

    expect(reviewed.item).toBeNull();
    expect(reviewed.skippedList).toEqual([{ number, reason: SKIP_REASON.REVIEWED }]);

    pushNewHead(ctx, number);

    expect(await getReviewItem(ctx)).toMatchObject({
      number,
      headSha: NEXT_SHA,
      previousReview: {
        commentId: output.commentId,
        agent: AGENT,
        sha: HEAD_SHA,
        verdict: 'changes',
        mustfix: '1',
      },
    });
  });

  it('never offers a pull request by an outsider or from a fork', async () => {
    const ctx = createTestContext();
    const outsider = seedGreenPull(ctx, { authorLogin: OUTSIDER_LOGIN });
    const fork = seedGreenPull(ctx, { isFork: true });
    const queue = await getReviewQueue(ctx);

    expect(queue.item).toBeNull();
    expect(queue.skippedList).toEqual([
      { number: outsider, reason: SKIP_REASON.UNTRUSTED_AUTHOR },
      { number: fork, reason: SKIP_REASON.FORK_HEAD },
    ]);
  });

  it('offers a needs human pull request until its head SHA has a verdict, and leaves the label alone', async () => {
    const { ctx, number } = createPullScene({ labelList: ['needs human'] });

    expect(await getReviewItem(ctx)).toMatchObject({ number, headSha: HEAD_SHA });

    await postVerdict(ctx, number);

    const reviewed = await getReviewQueue(ctx);

    expect(reviewed.item).toBeNull();
    expect(reviewed.skippedList).toEqual([{ number, reason: SKIP_REASON.REVIEWED }]);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['needs human']);

    pushNewHead(ctx, number);

    expect(await getReviewItem(ctx)).toMatchObject({ number, headSha: NEXT_SHA });
    expect(ctx.gh.store.writeList.map((write) => write.call)).toEqual(['createComment']);
  });

  it.each([
    ['a draft', { draft: true }, SKIP_REASON.DRAFT],
    ['a fork head', { isFork: true }, SKIP_REASON.FORK_HEAD],
    ['an outsider', { authorLogin: OUTSIDER_LOGIN }, SKIP_REASON.UNTRUSTED_AUTHOR],
    [
      'an unanswered needs input',
      { labelList: ['needs human', 'needs input'] },
      SKIP_REASON.NEEDS_INPUT,
    ],
  ])('still skips a needs human pull request that is %s', async (_name, pullFieldMap, reason) => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx, { labelList: ['needs human'], ...pullFieldMap });
    const queue = await getReviewQueue(ctx);

    expect(queue.item).toBeNull();
    expect(queue.skippedList).toEqual([{ number, reason }]);
  });

  it('keeps needs human as a skip for the PRD reviewer and for issue queues', async () => {
    const ctx = createTestContext();
    const prd = seedGreenPull(ctx, { labelList: ['PRD', 'needs human'] });
    const story = ctx.gh.seedIssue({ labelList: ['story', 'ready', 'needs human'] });

    expect(await getSkippedList(ctx, 'prd-reviewer')).toEqual([
      { number: prd, reason: SKIP_REASON.NEEDS_HUMAN },
    ]);
    expect(await getSkippedList(ctx, 'team-lead')).toEqual([
      { number: story, reason: SKIP_REASON.NEEDS_HUMAN },
    ]);
  });

  it('does not report a verdict forged by an outsider as the previous review', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    ctx.gh.seedComment({
      number,
      authorLogin: OUTSIDER_LOGIN,
      body: withMarker({
        role: ROLE,
        agent: AGENT,
        kind: 'review',
        sha: HEAD_SHA,
        verdict: 'pass',
      }),
    });

    const { item } = await getReviewQueue(ctx);

    expect(item).toMatchObject({ number, headSha: HEAD_SHA });
    expect(item.previousReview).toBeUndefined();
  });
});

describe('getReviewState', () => {
  it('reports no verdict, a current verdict and a verdict for another SHA', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    expect(await getReviewState(ctx, { number, role: ROLE })).toEqual({
      pr: number,
      type: 'code',
      role: ROLE,
      expectedRole: ROLE,
      headSha: HEAD_SHA,
      state: REVIEW_STATE.NO_VERDICT,
      reviewable: true,
      refusal: null,
      requirements: null,
      previousReview: null,
    });

    const { output } = await postVerdict(ctx, number, CHANGES);

    expect(await getReviewState(ctx, { number, role: ROLE })).toMatchObject({
      state: REVIEW_STATE.REVIEWED,
      reviewable: false,
      refusal: REVIEW_REFUSAL.ALREADY_REVIEWED,
      previousReview: { commentId: output.commentId, sha: HEAD_SHA, verdict: 'changes' },
    });

    pushNewHead(ctx, number);

    expect(await getReviewState(ctx, { number, role: ROLE })).toMatchObject({
      headSha: NEXT_SHA,
      state: REVIEW_STATE.STALE_VERDICT,
      reviewable: true,
      refusal: null,
      previousReview: { commentId: output.commentId, sha: HEAD_SHA, verdict: 'changes' },
    });
  });

  it('ignores a verdict of another reviewer role', async () => {
    const ctx = createTestContext();
    const number = seedGreenPull(ctx);

    ctx.gh.seedComment({
      number,
      body: withMarker({
        role: 'prd-reviewer',
        agent: 'prd-reviewer-1',
        kind: 'review',
        sha: HEAD_SHA,
        verdict: 'pass',
      }),
    });

    expect(await getReviewState(ctx, { number, role: ROLE })).toMatchObject({
      state: REVIEW_STATE.NO_VERDICT,
      previousReview: null,
    });
  });
});

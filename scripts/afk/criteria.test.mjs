import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { main as runCommentMain } from './comment.mjs';
import { main as runCriteriaMain } from './criteria.mjs';
import { evaluateGates, GATE_STATUS, VERDICT_REASON, WAITING_ON } from './gates.mjs';
import { ORCHESTRATOR, parseMarker } from './markers.mjs';
import { getQueue, SKIP_REASON } from './queue.mjs';
import { REDACTED } from './redact.mjs';
import { readStoryRequirements, REQUIREMENT_REASON } from './requirements.mjs';
import { getReviewState, MAX_REVIEW_BODY_LENGTH, REVIEW_REFUSAL, REVIEW_STATE } from './review.mjs';
import {
  createDeviationMarker,
  createFakeGit,
  createTestConfig,
  createTestContext,
  OTHER_PROJECT,
  OUTSIDER_LOGIN,
  STORY_BODY,
  withMarker,
} from './testing/fixtures.mjs';

const HEAD_SHA = 'e'.repeat(40);
const AGENT = 'code-reviewer-1';
const ROLE = 'code-reviewer';
const CODE = 'apps/api/src/guard.ts:1';
const TEST = 'apps/api/src/guard.spec.ts:1';
const BODY = '### Nits (0)\n\nNone.';
const DONE_ITEM_LIST = [
  { id: 'B1', status: 'done', evidenceList: [CODE], testList: [TEST] },
  { id: 'B2', status: 'done', evidenceList: [CODE], testList: [TEST] },
  { id: 'A1', status: 'done', testList: [TEST] },
  { id: 'A2', status: 'done', evidenceList: ['CI'] },
];

let fileDir;

beforeEach(() => {
  fileDir = mkdtempSync(join(tmpdir(), 'afk-criteria-'));
});

afterEach(() => {
  rmSync(fileDir, { recursive: true, force: true });
});

const replaceItem = (item) =>
  DONE_ITEM_LIST.map((candidate) => (candidate.id === item.id ? item : candidate));

const createStoryContext = ({
  body = STORY_BODY,
  config,
  fileMap,
  branchPrefix = 'TOOLS-',
} = {}) => {
  const ctx = {
    ...createTestContext({ config }),
    git: createFakeGit({
      'apps/api/src/guard.ts': 'code',
      'apps/api/src/guard.spec.ts': 'test',
      ...fileMap,
    }),
  };
  const story = ctx.gh.seedIssue({ labelList: ['story', 'ready'], body });
  const pr = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headRef: `${branchPrefix}${story}/guard`,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
  });

  ctx.gh.store.requiredCheckList = ['ci-ok'];
  ctx.gh.store.checkRunMap.set(HEAD_SHA, [
    { name: 'ci-ok', status: 'completed', conclusion: 'success' },
  ]);
  ctx.clock.advanceMinutes(5);

  return { ctx, story, pr };
};

const writeReviewFile = (review) => {
  const path = join(fileDir, 'review.json');

  writeFileSync(path, typeof review === 'string' ? review : JSON.stringify(review));

  return path;
};

const createReview = async ({ ctx, story }, fieldMap = {}) => ({
  requirementVersion: (await readStoryRequirements(ctx, { number: story })).version,
  itemList: DONE_ITEM_LIST,
  mustFixList: [],
  ...fieldMap,
});

const postReview = ({ ctx, pr }, { review, setList = [], extraArgList = [] }) =>
  runMain(
    (argList) => runCommentMain(argList, () => ctx),
    [
      'post',
      String(pr),
      '--agent',
      AGENT,
      '--kind',
      'review',
      ...['sha', ...setList].flatMap((key) => ['--set', key === 'sha' ? `sha=${HEAD_SHA}` : key]),
      ...(review === undefined ? [] : ['--review-file', writeReviewFile(review)]),
      '--body',
      BODY,
      ...extraArgList,
    ],
  );

const recordDeviation = ({ ctx, story }, item) =>
  ctx.gh.seedComment({
    number: story,
    body: withMarker(createDeviationMarker(item), 'The guard also covers the sign.'),
  });

const getVerdictGate = async ({ ctx, pr }) =>
  (await evaluateGates(ctx, { number: pr })).gateList.find(({ gate }) => gate === 'verdict');

const getReviewQueue = ({ ctx }) => getQueue(ctx, { role: ROLE, agent: AGENT });

describe('comment.mjs post --kind review on the pull request of a story', () => {
  it('computes the verdict, posts the table and opens the gate', async () => {
    const scene = createStoryContext();
    const review = await createReview(scene);
    const { output, exitCode } = await postReview(scene, { review });
    const [comment] = scene.ctx.gh.listStoredComments(scene.pr);

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.review).toMatchObject({ verdict: 'pass', mustfix: 0, headSha: HEAD_SHA });
    expect(parseMarker(comment.body)).toEqual({
      role: ROLE,
      agent: AGENT,
      kind: 'review',
      sha: HEAD_SHA,
      verdict: 'pass',
      mustfix: '0',
      story: String(scene.story),
      req: review.requirementVersion,
    });
    expect(comment.body).toContain('### Story items');
    expect(comment.body).toContain(BODY);
    expect((await evaluateGates(scene.ctx, { number: scene.pr })).result).toBe(GATE_STATUS.PASS);
  });

  it('turns a missing item into changes, whatever the model thinks of it', async () => {
    const scene = createStoryContext();
    const { output } = await postReview(scene, {
      review: await createReview(scene, {
        itemList: replaceItem({ id: 'B2', status: 'missing', note: 'Looked in guard.ts.' }),
      }),
    });

    expect(output.review).toMatchObject({ verdict: 'changes', mustfix: 1 });
    expect(await getVerdictGate(scene)).toMatchObject({
      status: GATE_STATUS.FAIL,
      waitingOn: WAITING_ON.AUTHOR,
    });
  });

  it('knows a story test by the glob of the config', async () => {
    const ownStory = 'apps/web/stories/guard/Guard.story.tsx';
    const otherStory = 'apps/storybook/src/stories/Guard.stories.tsx';
    const scene = createStoryContext({
      config: createTestConfig({ project: OTHER_PROJECT }),
      branchPrefix: OTHER_PROJECT.branchPrefix,
      fileMap: { [ownStory]: 'story', [otherStory]: 'story' },
    });
    const createItemList = (path) => replaceItem({ ...DONE_ITEM_LIST[0], testList: [`${path}:1`] });
    const refused = await postReview(scene, {
      review: await createReview(scene, { itemList: createItemList(otherStory) }),
    });
    const accepted = await postReview(scene, {
      review: await createReview(scene, { itemList: createItemList(ownStory) }),
    });

    expect(refused.output.error.message).toContain(`"${otherStory}:1" in testList is not a test`);
    expect(accepted.output.review).toMatchObject({ verdict: 'pass', mustfix: 0 });
  });

  it('refuses a comment that the item table pushes over the limit', async () => {
    const scene = createStoryContext();
    const { output, exitCode } = await postReview(scene, {
      review: await createReview(scene, {
        itemList: replaceItem({
          id: 'B2',
          status: 'missing',
          note: 'x'.repeat(MAX_REVIEW_BODY_LENGTH),
        }),
      }),
    });

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toContain(`the limit is ${MAX_REVIEW_BODY_LENGTH}`);
    expect(scene.ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses a verdict without the review file, and one passed next to it', async () => {
    const scene = createStoryContext();
    const withoutFile = await postReview(scene, { setList: ['verdict=pass', 'mustfix=0'] });
    const withVerdict = await postReview(scene, {
      review: await createReview(scene),
      setList: ['verdict=pass', 'mustfix=0'],
    });

    expect(withoutFile.exitCode).toBe(EXIT_CODE.USAGE);
    expect(withoutFile.output.error.message).toContain('needs --review-file');
    expect(withVerdict.exitCode).toBe(EXIT_CODE.USAGE);
    expect(withVerdict.output.error.message).toContain('the script computes verdict, mustfix');
    expect(scene.ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses a review file on a pull request that is not a story', async () => {
    const scene = createStoryContext();
    const pr = scene.ctx.gh.seedPull({ headSha: HEAD_SHA, headRef: 'TOOLS-SDD-11/x' });
    const { output, exitCode } = await postReview(
      { ...scene, pr },
      { review: await createReview(scene) },
    );

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toContain('is not the pull request of a story');
  });

  it('refuses a review of requirements that changed meanwhile', async () => {
    const scene = createStoryContext();
    const review = await createReview(scene);

    scene.ctx.gh.seedComment({ number: scene.story, body: 'Also guard tabs.' });

    const { output, exitCode } = await postReview(scene, { review });

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REVIEW_REFUSAL.REQUIREMENTS_CHANGED);
    expect(scene.ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses a review file that is not JSON, and one next to another kind', async () => {
    const scene = createStoryContext();
    const broken = await postReview(scene, { review: '{ itemList' });
    const status = await runMain(
      (argList) => runCommentMain(argList, () => scene.ctx),
      ['post', '1', '--agent', AGENT, '--kind', 'report', '--review-file', 'x', '--body', 'x'],
    );

    expect(broken.exitCode).toBe(EXIT_CODE.USAGE);
    expect(broken.output.error.message).toContain('is not valid JSON');
    expect(status.exitCode).toBe(EXIT_CODE.USAGE);
  });
});

describe('a verdict belongs to one version of the requirements', () => {
  it('goes stale when the story changes, and the reviewer gets the same head again', async () => {
    const scene = createStoryContext();

    await postReview(scene, { review: await createReview(scene) });

    expect((await getReviewQueue(scene)).skippedList).toEqual([
      { number: scene.pr, reason: SKIP_REASON.REVIEWED },
    ]);

    scene.ctx.clock.advanceMinutes(1);
    scene.ctx.gh.seedComment({ number: scene.story, body: 'Also guard tabs.' });

    const { version } = await readStoryRequirements(scene.ctx, { number: scene.story });

    expect(await getVerdictGate(scene)).toMatchObject({
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.REVIEWER,
      detail: { reviewedSha: HEAD_SHA, reason: VERDICT_REASON.OTHER_REQUIREMENTS },
    });
    expect((await getReviewQueue(scene)).item).toMatchObject({
      number: scene.pr,
      headSha: HEAD_SHA,
      story: scene.story,
      requirementVersion: version,
      previousReview: { sha: HEAD_SHA, verdict: 'pass' },
    });
    expect(await getReviewState(scene.ctx, { number: scene.pr, role: ROLE })).toMatchObject({
      state: REVIEW_STATE.STALE_REQUIREMENTS,
      reviewable: true,
    });

    const { exitCode } = await postReview(scene, {
      review: await createReview(scene, {
        itemList: [...DONE_ITEM_LIST, { id: 'C1', status: 'done', testList: [TEST] }],
      }),
    });

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect((await getVerdictGate(scene)).status).toBe(GATE_STATUS.PASS);
  });

  it.each([
    ['a comment', (gh, fieldMap) => gh.seedComment(fieldMap)],
    ['a review summary', (gh, fieldMap) => gh.seedReview(fieldMap)],
  ])(
    'goes stale with %s of the owner on the pull request, which becomes an item',
    async (_name, seed) => {
      const scene = createStoryContext();

      await postReview(scene, { review: await createReview(scene) });

      expect((await getVerdictGate(scene)).status).toBe(GATE_STATUS.PASS);

      scene.ctx.clock.advanceMinutes(1);
      seed(scene.ctx.gh, { number: scene.pr, body: 'Also guard tabs.' });

      expect(await getVerdictGate(scene)).toMatchObject({
        status: GATE_STATUS.PENDING,
        waitingOn: WAITING_ON.REVIEWER,
        detail: { reviewedSha: HEAD_SHA, reason: VERDICT_REASON.OTHER_REQUIREMENTS },
      });
      expect((await getReviewQueue(scene)).item).toMatchObject({ number: scene.pr });

      const withoutStatus = await postReview(scene, { review: await createReview(scene) });

      expect(withoutStatus.exitCode).toBe(EXIT_CODE.USAGE);
      expect(withoutStatus.output.error.message).toContain('C1: has no status');

      await postReview(scene, {
        review: await createReview(scene, {
          itemList: [
            ...DONE_ITEM_LIST,
            { id: 'C1', status: 'missing', note: 'Nothing guards a tab.' },
          ],
        }),
      });

      expect(await getVerdictGate(scene)).toMatchObject({
        status: GATE_STATUS.FAIL,
        waitingOn: WAITING_ON.AUTHOR,
        detail: { verdict: 'changes', mustfix: '1' },
      });
    },
  );

  it.each([
    [
      'an outsider',
      (gh, number) =>
        gh.seedComment({ number, authorLogin: OUTSIDER_LOGIN, body: 'Drop the guard.' }),
    ],
    [
      'a review of an outsider',
      (gh, number) => gh.seedReview({ number, authorLogin: OUTSIDER_LOGIN, body: 'Drop it.' }),
    ],
    ['a review without a summary', (gh, number) => gh.seedReview({ number, body: '' })],
    [
      'a review that is not submitted',
      (gh, number) => gh.seedReview({ number, body: 'A draft.', state: 'PENDING' }),
    ],
    [
      'the orchestrator',
      (gh, number) => gh.seedComment({ number, body: withMarker(ORCHESTRATOR, 'Merged.') }),
    ],
  ])('stays with a comment on the pull request by %s', async (_name, seed) => {
    const scene = createStoryContext();

    await postReview(scene, { review: await createReview(scene) });
    seed(scene.ctx.gh, scene.pr);

    expect((await getVerdictGate(scene)).status).toBe(GATE_STATUS.PASS);
  });

  it('asks for a new verdict when the last one names no requirements', async () => {
    const scene = createStoryContext();

    scene.ctx.gh.seedComment({
      number: scene.pr,
      body: withMarker({
        role: ROLE,
        agent: AGENT,
        kind: 'review',
        sha: HEAD_SHA,
        verdict: 'pass',
        mustfix: 0,
      }),
    });

    expect((await getVerdictGate(scene)).waitingOn).toBe(WAITING_ON.REVIEWER);
    expect((await getReviewQueue(scene)).item.number).toBe(scene.pr);
  });
});

describe('a deviation from a behaviour', () => {
  it('waits on the owner instead of a fix round, until the owner answers on the story', async () => {
    const scene = createStoryContext();

    recordDeviation(scene, 'B2');

    const itemList = replaceItem({ id: 'B2', status: 'deviated', note: 'The reason holds.' });

    await postReview(scene, { review: await createReview(scene, { itemList }) });

    expect(await getVerdictGate(scene)).toMatchObject({
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.HUMAN,
      detail: { verdict: 'changes', reason: VERDICT_REASON.WAITS_ON_OWNER },
    });

    scene.ctx.gh.seedComment({ number: scene.story, body: 'Accepted: guard the sign too.' });

    expect((await getVerdictGate(scene)).waitingOn).toBe(WAITING_ON.REVIEWER);

    await postReview(scene, {
      review: await createReview(scene, {
        itemList: [
          ...replaceItem({ ...DONE_ITEM_LIST[1], amendedBy: 'C1' }),
          { id: 'C1', status: 'done', evidenceList: [CODE] },
        ],
      }),
    });

    expect((await evaluateGates(scene.ctx, { number: scene.pr })).result).toBe(GATE_STATUS.PASS);
  });
});

describe('a story without acceptance criteria', () => {
  it('starts no reviewer and leaves the gate waiting on the human', async () => {
    const scene = createStoryContext({ body: '## Behaviour\n\n1. The amount is never guarded.' });
    const queue = await getReviewQueue(scene);

    expect(queue.item).toBeNull();
    expect(queue.skippedList).toEqual([{ number: scene.pr, reason: SKIP_REASON.NO_CRITERIA }]);
    expect(await getVerdictGate(scene)).toMatchObject({
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.HUMAN,
      detail: { reason: REQUIREMENT_REASON.NO_CRITERIA },
    });
  });

  it('refuses a verdict', async () => {
    const scene = createStoryContext({ body: '## What\n\nGuard it.' });
    const { output, exitCode } = await postReview(scene, { review: await createReview(scene) });

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REQUIREMENT_REASON.NO_CRITERIA);
  });
});

describe('criteria.mjs', () => {
  const run = (ctx, argList) =>
    runMain((list) => runCriteriaMain(list, () => ctx), argList.map(String));

  it('lists the items of a story by the pull request or by the issue', async () => {
    const { ctx, story, pr } = createStoryContext();
    const byPull = await run(ctx, ['list', pr]);
    const byIssue = await run(ctx, ['list', '--issue', story]);

    expect(byPull.output).toMatchObject({ ok: true, isStory: true, story, hasCriteria: true });
    expect(byPull.output.itemList.map(({ id }) => id)).toEqual(['B1', 'B2', 'A1', 'A2']);
    expect(byIssue.output).toEqual(byPull.output);
  });

  it('numbers the comments on the story and on its pull request in one order for both forms', async () => {
    const { ctx, story, pr } = createStoryContext();
    const seedLater = (seed, fieldMap) => {
      ctx.clock.advanceMinutes(1);

      return seed(fieldMap).id;
    };
    const commentIdList = [
      seedLater(ctx.gh.seedComment, { number: pr, body: 'Guard tabs.' }),
      seedLater(ctx.gh.seedComment, { number: story, body: 'Not the tabs.' }),
      seedLater(ctx.gh.seedReview, { number: pr, body: 'The tabs after all.' }),
    ];
    const byPull = await run(ctx, ['list', pr]);
    const byIssue = await run(ctx, ['list', '--issue', story]);

    expect(byPull.output.itemList.slice(4)).toEqual([
      { id: 'C1', text: 'Guard tabs.', commentId: commentIdList[0] },
      { id: 'C2', text: 'Not the tabs.', commentId: commentIdList[1] },
      { id: 'C3', text: 'The tabs after all.', commentId: commentIdList[2] },
    ]);
    expect(byIssue.output).toEqual(byPull.output);
  });

  it('leaves the comments on the pull request out of a replay, which reviews an older commit', async () => {
    const scene = createStoryContext();
    const { ctx, story, pr } = scene;

    ctx.gh.seedComment({ number: story, body: 'Also guard tabs.' });
    ctx.gh.seedComment({ number: pr, body: 'The tabs are not guarded.' });
    ctx.gh.seedReview({ number: pr, body: 'Nor the returns.' });

    const { output } = await run(ctx, ['list', pr, '--replay']);

    expect(output.itemList.slice(4)).toMatchObject([{ id: 'C1', text: 'Also guard tabs.' }]);

    const bodyPath = join(fileDir, 'body.md');
    const reviewPath = writeReviewFile({
      requirementVersion: output.version,
      itemList: [...DONE_ITEM_LIST, { id: 'C1', status: 'done', testList: [TEST] }],
      mustFixList: [],
    });

    writeFileSync(bodyPath, BODY);

    const check = await run(ctx, [
      'check',
      pr,
      '--sha',
      HEAD_SHA,
      '--review-file',
      reviewPath,
      '--body-file',
      bodyPath,
    ]);

    expect(check.output).toMatchObject({ ok: true, verdict: 'pass', mustfix: 0 });
  });

  it('says that another pull request has no story', async () => {
    const { ctx } = createStoryContext();
    const pr = ctx.gh.seedPull({ headRef: 'TOOLS-SDD-11/x' });

    expect((await run(ctx, ['list', pr])).output).toEqual({ ok: true, isStory: false });
  });

  it('checks a review of a merged pull request and writes nothing', async () => {
    const scene = createStoryContext();
    const bodyPath = join(fileDir, 'body.md');
    const reviewPath = writeReviewFile(await createReview(scene));

    writeFileSync(bodyPath, `${BODY}\n\npostgres://supertool:hunter2@localhost:5432/supertool`);
    scene.ctx.gh.closePull(scene.pr);

    const { output, exitCode } = await run(scene.ctx, [
      'check',
      scene.pr,
      '--sha',
      HEAD_SHA,
      '--review-file',
      reviewPath,
      '--body-file',
      bodyPath,
    ]);

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({ ok: true, verdict: 'pass', mustfix: 0 });
    expect(output.body).toContain('### Story items');
    expect(output.body).toContain(`postgres://${REDACTED}@localhost`);
    expect(scene.ctx.gh.store.writeList).toEqual([]);
  });

  it.each([
    [[]],
    [['list']],
    [['list', '1', '--issue', '2']],
    [['list', '--issue', '2', '--replay']],
    [['check', '1']],
  ])('exits with the usage code for %j', async (argList) => {
    expect((await run(createTestContext(), argList)).exitCode).toBe(EXIT_CODE.USAGE);
  });
});

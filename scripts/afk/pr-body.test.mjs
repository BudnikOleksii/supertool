import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { parseMarker } from './markers.mjs';
import { editPullBody, main, PR_BODY_REASON } from './pr-body.mjs';
import {
  createTestConfig,
  createTestContext,
  OTHER_PROJECT,
  OUTSIDER_LOGIN,
  withMarker,
} from './testing/fixtures.mjs';

const AGENT = 'team-lead-1';
const NEW_BODY = '## Summary\n- fixed\n\nKnowledge delta: docs/sdd/spec.md\n\nCloses #1';
const GITHUB_TOKEN = `ghp_${'a1B2'.repeat(9)}`;

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const seedClaim = (ctx, { number, agent = AGENT, minutesAgo = 0 }) => {
  ctx.gh.seedComment({
    number,
    body: withMarker({
      role: 'team-lead',
      agent,
      kind: 'claim',
      at: ctx.clock.isoAfterMinutes(-minutesAgo),
    }),
  });
  ctx.clock.advanceMinutes(1);
};

const seedStoryWithPull = (ctx, { claimAgent = AGENT, pullFieldMap = {} } = {}) => {
  const story = ctx.gh.seedIssue({ labelList: ['story', 'in progress'] });

  if (claimAgent !== null) {
    seedClaim(ctx, { number: story, agent: claimAgent });
  }

  const pr = ctx.gh.seedPull({
    headRef: `TOOLS-${story}/the-story`,
    body: 'Knowledge delta: none',
    ...pullFieldMap,
  });

  return { story, pr };
};

const writeBodyFile = (text) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-pr-body-'));
  const path = join(root, 'body.md');

  rootList.push(root);
  writeFileSync(path, text);

  return path;
};

const readPullBody = async (ctx, pr) => {
  const { body } = await ctx.gh.getPull(pr);

  return body;
};

describe('editPullBody', () => {
  it('replaces the body of a PR from the claimed story branch and adds the hidden marker', async () => {
    const ctx = createTestContext();
    const { story, pr } = seedStoryWithPull(ctx);

    const result = await editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY });
    const body = await readPullBody(ctx, pr);

    expect(result).toEqual({
      ok: true,
      pr,
      issue: story,
      branch: `TOOLS-${story}/the-story`,
      agent: AGENT,
      redactionCount: 0,
    });
    expect(parseMarker(body)).toEqual({
      role: 'team-lead',
      agent: AGENT,
      kind: 'body',
      issue: String(story),
      at: ctx.clock.now().toISOString(),
    });
    expect(body.split('\n').slice(1).join('\n')).toBe(`${NEW_BODY}\n`);
  });

  it('knows a story branch by the prefix of the config, and names it in the refusal', async () => {
    const ctx = createTestContext({ config: createTestConfig({ project: OTHER_PROJECT }) });
    const { story, pr } = seedStoryWithPull(ctx);
    const ownPr = ctx.gh.seedPull({ headRef: `DOCKET-${story}/the-story` });

    expect(await editPullBody(ctx, { number: ownPr, agent: AGENT, body: NEW_BODY })).toMatchObject({
      ok: true,
      issue: story,
      branch: `DOCKET-${story}/the-story`,
    });
    await expect(
      editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY }),
    ).rejects.toMatchObject({
      code: PR_BODY_REASON.NOT_A_STORY_BRANCH,
      message: `the head branch "TOOLS-${story}/the-story" of #${pr} is not a DOCKET-<issue>/* branch`,
    });
  });

  it('keeps one marker when the new body was copied from the marked old one', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx);

    await editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY });
    await editPullBody(ctx, {
      number: pr,
      agent: AGENT,
      body: `${await readPullBody(ctx, pr)}\nmore`,
    });

    const body = await readPullBody(ctx, pr);

    expect(body.match(/<!-- afk:/g)).toHaveLength(1);
    expect(body.endsWith(`${NEW_BODY}\n\nmore\n`)).toBe(true);
  });

  it('accepts the agent’s own overdue claim when nobody else holds the story', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story', 'in progress'] });

    seedClaim(ctx, { number: story, minutesAgo: ctx.config.claim.ttlMinutes + 5 });

    const pr = ctx.gh.seedPull({ headRef: `TOOLS-${story}/x` });
    const { ok } = await editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY });

    expect(ok).toBe(true);
  });

  it('redacts secrets in the new body', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx);

    const result = await editPullBody(ctx, {
      number: pr,
      agent: AGENT,
      body: `token ${GITHUB_TOKEN}`,
    });

    expect(result.redactionCount).toBe(1);
    expect(await readPullBody(ctx, pr)).not.toContain(GITHUB_TOKEN);
  });

  it.each([
    ['a story claimed by another agent', { claimAgent: 'team-lead-2' }, PR_BODY_REASON.NOT_CLAIMED],
    ['an unclaimed story', { claimAgent: null }, PR_BODY_REASON.NOT_CLAIMED],
    [
      'a branch that is not a story branch',
      { pullFieldMap: { headRef: 'TOOLS-SDD-05/pr-body' } },
      PR_BODY_REASON.NOT_A_STORY_BRANCH,
    ],
    ['a fork head', { pullFieldMap: { isFork: true } }, PR_BODY_REASON.FORK_HEAD],
    [
      'a PR opened by an outsider',
      { pullFieldMap: { authorLogin: OUTSIDER_LOGIN } },
      PR_BODY_REASON.UNTRUSTED_AUTHOR,
    ],
    ['a closed PR', { pullFieldMap: { state: 'closed' } }, PR_BODY_REASON.NOT_OPEN],
  ])('refuses %s and leaves the body alone', async (_name, seedOptions, code) => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx, seedOptions);

    await expect(
      editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY }),
    ).rejects.toMatchObject({ code, exitCode: EXIT_CODE.REFUSED });
    expect(await readPullBody(ctx, pr)).toBe('Knowledge delta: none');
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses a story claimed by another agent whose claim is live, even after its own claim went stale', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story', 'in progress'] });

    seedClaim(ctx, { number: story, minutesAgo: ctx.config.claim.ttlMinutes + 5 });
    seedClaim(ctx, { number: story, agent: 'team-lead-2' });

    const pr = ctx.gh.seedPull({ headRef: `TOOLS-${story}/x` });

    await expect(
      editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY }),
    ).rejects.toMatchObject({ code: PR_BODY_REASON.NOT_CLAIMED });
  });

  it('ignores a forged claim by an outsider', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story', 'in progress'] });

    ctx.gh.seedComment({
      number: story,
      authorLogin: OUTSIDER_LOGIN,
      body: withMarker({
        role: 'team-lead',
        agent: AGENT,
        kind: 'claim',
        at: ctx.clock.now().toISOString(),
      }),
    });

    const pr = ctx.gh.seedPull({ headRef: `TOOLS-${story}/x` });

    await expect(
      editPullBody(ctx, { number: pr, agent: AGENT, body: NEW_BODY }),
    ).rejects.toMatchObject({ code: PR_BODY_REASON.NOT_CLAIMED });
  });

  it('refuses an empty body', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx);

    await expect(
      editPullBody(ctx, { number: pr, agent: AGENT, body: '  \n' }),
    ).rejects.toMatchObject({ code: PR_BODY_REASON.EMPTY_BODY });
  });
});

describe('pr-body.mjs command line', () => {
  it('reads the body from a file and edits the PR', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx);
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => ctx),
      [String(pr), '--agent', AGENT, '--body-file', writeBodyFile(NEW_BODY)],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({ ok: true, pr });
    expect(await readPullBody(ctx, pr)).toContain(NEW_BODY);
  });

  it('plans the edit in dry-run mode and writes nothing', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx);
    const dryRunCtx = { ...ctx, gh: ctx.gh.asDryRun() };
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => dryRunCtx),
      [String(pr), '--agent', AGENT, '--body-file', writeBodyFile(NEW_BODY), '--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.dryRun).toBe(true);
    expect(output.plannedCallList).toEqual([
      { call: 'updatePullBody', argList: [pr, expect.stringContaining(NEW_BODY)] },
    ]);
    expect(await readPullBody(ctx, pr)).toBe('Knowledge delta: none');
  });

  it('exits with the refusal code when the branch is not claimed by the agent', async () => {
    const ctx = createTestContext();
    const { pr } = seedStoryWithPull(ctx, { claimAgent: 'team-lead-2' });
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => ctx),
      [String(pr), '--agent', AGENT, '--body-file', writeBodyFile(NEW_BODY)],
    );

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(PR_BODY_REASON.NOT_CLAIMED);
  });

  it.each([
    ['no PR number', ['--agent', AGENT, '--body-file', 'x']],
    ['no agent', ['7', '--body-file', 'x']],
    ['no body file', ['7', '--agent', AGENT]],
    ['an unknown agent', ['7', '--agent', 'intern-1', '--body-file', 'x']],
    ['an unknown option', ['7', '--agent', AGENT, '--body', 'x']],
  ])('exits with the usage code for %s', async (_name, argList) => {
    const ctx = createTestContext();
    const { exitCode } = await runMain((args) => main(args, () => ctx), argList);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});

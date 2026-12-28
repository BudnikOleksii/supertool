import { describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { editAgentComment, main, postComment, prepareCommentBody } from './comment.mjs';
import { ORCHESTRATOR, parseMarker } from './markers.mjs';
import { parseEnvNameList, REDACTED, redactText } from './redact.mjs';
import { createTestContext, OUTSIDER_LOGIN, withMarker } from './testing/fixtures.mjs';

const STATUS_MARKER = { role: 'team-lead', agent: 'team-lead-1', kind: 'status', phase: 'spec' };
const GITHUB_TOKEN = `ghp_${'a1B2'.repeat(9)}`;
const FINE_GRAINED_TOKEN = `github_pat_${'A1b2C3d4E5'.repeat(4)}`;
const JWT = [
  'eyJhbGciOiJIUzI1NiJ9',
  'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
  'dBjftJeZ4CVPmB92K27uhbUJU1p1r',
].join('.');
const KEY_BOUNDARY_DASHES = '-'.repeat(5);
const PRIVATE_KEY = [
  `${KEY_BOUNDARY_DASHES}BEGIN OPENSSH PRIVATE KEY${KEY_BOUNDARY_DASHES}`,
  'b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ',
  `${KEY_BOUNDARY_DASHES}END OPENSSH PRIVATE KEY${KEY_BOUNDARY_DASHES}`,
].join('\n');

const runComment = (ctx, argList) => runMain((list) => main(list, () => ctx), argList);

const postAsOrchestrator = (ctx, number, extraArgList) =>
  runComment(ctx, ['post', String(number), '--agent', 'orchestrator-1', ...extraArgList]);

const createPapercutArgList = ({ target = 'papercuts', kind = 'papercut' } = {}) => [
  'post',
  target,
  '--agent',
  'team-lead-1',
  '--kind',
  kind,
  '--body',
  'The port was taken.',
];

describe('redactText', () => {
  it.each([
    ['a classic GitHub token', `token is ${GITHUB_TOKEN}.`, `token is ${REDACTED}.`],
    ['a fine-grained GitHub token', FINE_GRAINED_TOKEN, REDACTED],
    ['a JWT', `jwt=${JWT}`, `jwt=${REDACTED}`],
    [
      'a bearer header',
      'Authorization: Bearer abcdefghijklmnop0123456789',
      `Authorization: Bearer ${REDACTED}`,
    ],
    ['a private key block', `key:\n${PRIVATE_KEY}\nend`, `key:\n${REDACTED}\nend`],
    [
      'URL credentials',
      'postgres://supertool:hunter2@localhost:5432/supertool',
      `postgres://${REDACTED}@localhost:5432/supertool`,
    ],
    ['a provider API key', `sk-${'abcdefghij'.repeat(3)}`, REDACTED],
  ])('redacts %s', (_name, text, expected) => {
    expect(redactText({ text }).text).toBe(expected);
  });

  it('redacts an unterminated private key block to the end of the text', () => {
    expect(
      redactText({
        text: `log:\n${KEY_BOUNDARY_DASHES}BEGIN RSA PRIVATE KEY${KEY_BOUNDARY_DASHES}\nMIIEow`,
      }).text,
    ).toBe(`log:\n${REDACTED}`);
  });

  it('redacts the runtime values of the variables named in .env.example', () => {
    const result = redactText({
      text: 'auth failed with secret s3cr3t-value-from-env and port 5432',
      envNameList: ['BETTER_AUTH_SECRET', 'POSTGRES_PORT', 'UNSET_NAME'],
      env: { BETTER_AUTH_SECRET: 's3cr3t-value-from-env', POSTGRES_PORT: '5432', OTHER: 'port' },
    });

    expect(result).toEqual({
      text: `auth failed with secret ${REDACTED} and port 5432`,
      redactionCount: 1,
    });
  });

  it('redacts only variables whose name marks a secret', () => {
    const result = redactText({
      text: 'user supertool on db supertool_db signed with s3cr3t-value-from-env and api-token-value',
      envNameList: ['POSTGRES_USER', 'POSTGRES_DB', 'BETTER_AUTH_SECRET', 'API_TOKEN'],
      env: {
        POSTGRES_USER: 'supertool',
        POSTGRES_DB: 'supertool_db',
        BETTER_AUTH_SECRET: 's3cr3t-value-from-env',
        API_TOKEN: 'api-token-value',
      },
    });

    expect(result).toEqual({
      text: `user supertool on db supertool_db signed with ${REDACTED} and ${REDACTED}`,
      redactionCount: 2,
    });
  });

  it('never redacts values of variables that .env.example does not name', () => {
    expect(
      redactText({
        text: 'home is /Users/someone',
        envNameList: ['BETTER_AUTH_SECRET'],
        env: { HOME: '/Users/someone' },
      }).text,
    ).toBe('home is /Users/someone');
  });

  it('leaves ordinary prose, SHAs and paths untouched', () => {
    const text =
      'Reviewed 0cbc33b748d92047fb1f33a7ebedb8b93803e4ce in apps/api/src/auth/auth.service.ts; see https://github.com/owner/repo/pull/1';

    expect(redactText({ text })).toEqual({ text, redactionCount: 0 });
  });

  it('counts every redaction', () => {
    expect(
      redactText({ text: `${GITHUB_TOKEN} and ${GITHUB_TOKEN} and ${JWT}` }).redactionCount,
    ).toBe(3);
  });
});

describe('env names', () => {
  it('parses names and skips comments and blank lines', () => {
    expect(
      parseEnvNameList('# comment\nPOSTGRES_USER=supertool\n\nexport API_PORT=3001\n'),
    ).toEqual(['POSTGRES_USER', 'API_PORT']);
  });
});

describe('prepareCommentBody', () => {
  it('puts the marker on the first line and redacts the body', () => {
    const prepared = prepareCommentBody({
      marker: STATUS_MARKER,
      body: `Pushed with ${GITHUB_TOKEN}`,
      redaction: { envNameList: [], env: {} },
    });

    expect(prepared.body).toBe(
      `<!-- afk:role=team-lead agent=team-lead-1 kind=status phase=spec -->\nPushed with ${REDACTED}`,
    );
    expect(prepared.redactionCount).toBe(1);
  });
});

describe('postComment and editAgentComment', () => {
  it('posts a marked, redacted comment through gh', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const comment = await postComment(ctx, {
      number,
      marker: STATUS_MARKER,
      body: `curl -H "Authorization: Bearer ${'x'.repeat(24)}"`,
    });
    const [stored] = ctx.gh.listStoredComments(number);

    expect(stored.id).toBe(comment.id);
    expect(parseMarker(stored.body)).toEqual(STATUS_MARKER);
    expect(stored.body).not.toContain('x'.repeat(24));
  });

  it('edits an agent comment and keeps it marked', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const original = ctx.gh.seedComment({ number, body: withMarker(STATUS_MARKER, 'old') });

    await editAgentComment(ctx, {
      commentId: original.id,
      marker: { ...STATUS_MARKER, phase: 'implement' },
      body: 'new',
    });

    expect(ctx.gh.listStoredComments(number)[0].body).toBe(
      '<!-- afk:role=team-lead agent=team-lead-1 kind=status phase=implement -->\nnew',
    );
  });

  it.each([
    ['a human comment', { body: 'Use option B.' }],
    [
      'a comment by an outsider with a forged marker',
      { authorLogin: OUTSIDER_LOGIN, body: withMarker(STATUS_MARKER) },
    ],
    [
      'a comment whose marker cannot be read',
      { body: '<!-- afk:role=team-lead agent=team-lead-1 kind=note -->\nold' },
    ],
  ])('refuses to edit %s', async (_name, commentFieldMap) => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const target = ctx.gh.seedComment({ number, ...commentFieldMap });

    await expect(
      editAgentComment(ctx, { commentId: target.id, marker: STATUS_MARKER, body: 'x' }),
    ).rejects.toMatchObject({ code: 'not-an-agent-comment', exitCode: EXIT_CODE.REFUSED });
    expect(ctx.gh.listStoredComments(number)[0].body).toBe(target.body);
  });
});

describe('comment.mjs command line', () => {
  it('prints the planned gh call in dry-run mode and writes nothing', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const dryRunCtx = { ...ctx, gh: ctx.gh.asDryRun() };
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => dryRunCtx),
      [
        'post',
        String(number),
        '--agent',
        'team-lead-1',
        '--kind',
        'status',
        '--set',
        'phase=spec',
        '--body',
        'Next: spec.',
        '--dry-run',
      ],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.dryRun).toBe(true);
    expect(output.plannedCallList).toEqual([
      {
        call: 'createComment',
        argList: [
          number,
          '<!-- afk:role=team-lead agent=team-lead-1 kind=status phase=spec -->\nNext: spec.',
        ],
      },
    ]);
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('posts a papercut to the oldest open issue with the label', async () => {
    const ctx = createTestContext();

    ctx.gh.seedIssue({ labelList: ['papercut'], state: 'closed' });
    ctx.gh.seedPull({ labelList: ['papercut'] });

    const number = ctx.gh.seedIssue({ labelList: ['papercut'] });

    ctx.clock.advanceMinutes(1);
    ctx.gh.seedIssue({ labelList: ['papercut'] });

    const { exitCode } = await runComment(ctx, createPapercutArgList());

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(ctx.gh.listStoredComments(number).map(({ body }) => body)).toEqual([
      '<!-- afk:role=team-lead agent=team-lead-1 kind=papercut -->\nThe port was taken.',
    ]);
  });

  it('refuses a papercut when no issue collects them', async () => {
    const { exitCode, output } = await runComment(createTestContext(), createPapercutArgList());

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe('no-papercut-issue');
  });

  it.each([
    ['a papercut on another issue', { target: '1' }],
    ['another kind among the papercuts', { kind: 'report' }],
  ])('refuses %s', async (name, fieldMap) => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['papercut'] });
    const { exitCode } = await runComment(ctx, createPapercutArgList(fieldMap));

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(ctx.gh.listStoredComments(number)).toEqual([]);
  });

  it('does not turn another comment into a papercut', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const comment = ctx.gh.seedComment({ number, body: withMarker(STATUS_MARKER, 'old') });
    const { exitCode } = await runComment(ctx, [
      'edit',
      ...createPapercutArgList({ target: String(comment.id) }).slice(1),
    ]);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(ctx.gh.listStoredComments(number)).toEqual([comment]);
  });

  it('exits with the usage code when the agent is missing or unknown', async () => {
    const ctx = createTestContext();
    const missing = await runComment(ctx, ['post', '1']);
    const unknown = await runComment(ctx, [
      'post',
      '1',
      '--agent',
      'intern-1',
      '--kind',
      'status',
      '--body',
      'x',
    ]);

    expect(missing.exitCode).toBe(EXIT_CODE.USAGE);
    expect(unknown.exitCode).toBe(EXIT_CODE.USAGE);
  });
});

describe('comment.mjs from the orchestrator session', () => {
  it.each([
    ['a story', (ctx) => ctx.gh.seedIssue({ labelList: ['story'] })],
    ['a pull request', (ctx) => ctx.gh.seedPull()],
  ])('posts a marked and redacted report on %s', async (_name, seed) => {
    const ctx = createTestContext();
    const number = seed(ctx);
    const { exitCode } = await postAsOrchestrator(ctx, number, [
      '--kind',
      'report',
      '--body',
      `Re-ran the job with ${GITHUB_TOKEN}.`,
    ]);

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(ctx.gh.listStoredComments(number)[0].body).toBe(
      `<!-- afk:role=orchestrator agent=orchestrator-1 kind=report -->\nRe-ran the job with ${REDACTED}.`,
    );
  });

  it.each([
    ['a claim', ['--kind', 'claim']],
    ['a status', ['--kind', 'status', '--set', 'phase=gate']],
    ['a deviation', ['--kind', 'deviation', '--set', 'item=A1']],
    ['a verdict', ['--kind', 'review', '--set', `sha=${'a'.repeat(40)}`, '--set', 'verdict=pass']],
    ['a report turned into a deviation', ['--kind', 'report', '--set', 'kind=deviation']],
    ['a report in the name of a role', ['--kind', 'report', '--set', 'role=code-reviewer']],
  ])('refuses %s', async (_name, extraArgList) => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({ labelList: ['story'] });
    const { exitCode, output } = await postAsOrchestrator(ctx, number, [
      ...extraArgList,
      '--body',
      'x',
    ]);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toContain('orchestrator-1 is not a role');
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('knows one session only', async () => {
    const ctx = createTestContext();
    const { exitCode } = await runComment(ctx, [
      'post',
      String(ctx.gh.seedIssue()),
      '--agent',
      'orchestrator-2',
      '--kind',
      'report',
      '--body',
      'x',
    ]);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });

  it('edits its own comment and never the comment of a role, nor a role its comment', async () => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue();
    const own = ctx.gh.seedComment({ number, body: withMarker(ORCHESTRATOR, 'old') });
    const foreign = ctx.gh.seedComment({ number, body: withMarker(STATUS_MARKER, 'old') });
    const edit = (commentId, agent = 'orchestrator-1') =>
      runComment(ctx, [
        'edit',
        String(commentId),
        '--agent',
        agent,
        '--kind',
        'report',
        '--body',
        'new',
      ]);

    const { exitCode } = await edit(own.id);

    expect(exitCode).toBe(EXIT_CODE.OK);

    for (const refused of [await edit(foreign.id), await edit(own.id, 'team-lead-1')]) {
      expect(refused).toMatchObject({
        exitCode: EXIT_CODE.REFUSED,
        output: { error: { code: 'not-its-own-comment' } },
      });
    }

    expect(ctx.gh.listStoredComments(number).map(({ body }) => body)).toEqual([
      withMarker(ORCHESTRATOR, 'new'),
      foreign.body,
    ]);
  });
});

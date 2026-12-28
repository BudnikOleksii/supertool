import { describe, expect, it } from 'vitest';

import { EXIT_CODE } from './cli.mjs';
import { createGh, DRY_RUN_COMMENT_ID, GhError } from './gh.mjs';

const createRunner = (responseList) => {
  const callList = [];
  const run = async (call) => {
    callList.push(call);

    const response = responseList[callList.length - 1] ?? {};

    return {
      exitCode: response.exitCode ?? 0,
      stdout: response.stdout === undefined ? '' : JSON.stringify(response.stdout),
      stderr: response.stderr ?? '',
    };
  };

  return { run, callList };
};

const createReviewThreadPage = (nodeList) => ({
  data: { repository: { pullRequest: { reviewThreads: { nodes: nodeList } } } },
});

const runRefusedMerge = async () => ({
  exitCode: 1,
  stdout: '',
  stderr: 'head commit mismatch',
});

describe('createGh reads', () => {
  it('lists issues oldest first with every label and flattens the pages', async () => {
    const { run, callList } = createRunner([{ stdout: [[{ number: 1 }], [{ number: 2 }]] }]);
    const gh = createGh({ run });

    expect(await gh.listIssues({ labelList: ['story', 'needs human'] })).toEqual([
      { number: 1 },
      { number: 2 },
    ]);
    expect(callList).toEqual([
      {
        argList: [
          'api',
          '--paginate',
          '--slurp',
          'repos/{owner}/{repo}/issues?state=open&sort=created&direction=asc&per_page=100&labels=story,needs%20human',
        ],
        input: undefined,
      },
    ]);
  });

  it('lists the reviews of a pull request across pages', async () => {
    const { run, callList } = createRunner([{ stdout: [[{ id: 1 }], [{ id: 2 }]] }]);

    expect(await createGh({ run }).listReviews(7)).toEqual([{ id: 1 }, { id: 2 }]);
    expect(callList[0].argList).toEqual([
      'api',
      '--paginate',
      '--slurp',
      'repos/{owner}/{repo}/pulls/7/reviews?per_page=100',
    ]);
  });

  it('collects check runs across pages', async () => {
    const { run } = createRunner([
      { stdout: [{ check_runs: [{ name: 'lint' }] }, { check_runs: [{ name: 'test' }] }] },
    ]);

    expect(await createGh({ run }).listCheckRuns('abc')).toEqual([
      { name: 'lint' },
      { name: 'test' },
    ]);
  });

  it('reads a file at a commit and the merge base of a branch', async () => {
    const { run, callList } = createRunner([
      { stdout: { merge_base_commit: { sha: 'abc' } } },
      { stdout: { content: 'eyJh\nIjoxfQ==\n', encoding: 'base64' } },
    ]);
    const gh = createGh({ run });

    expect(await gh.getMergeBaseSha({ base: 'main', head: 'def' })).toBe('abc');
    expect(await gh.getFileText({ path: 'package.json', ref: 'abc' })).toBe('{"a":1}');
    expect(callList.map(({ argList }) => argList.at(-1))).toEqual([
      'repos/{owner}/{repo}/compare/main...def',
      'repos/{owner}/{repo}/contents/package.json?ref=abc',
    ]);
  });

  it('reads the review threads of a pull request through GraphQL across pages', async () => {
    const { run, callList } = createRunner([
      {
        stdout: [
          createReviewThreadPage([
            {
              id: 'PRRT_1',
              isResolved: false,
              isOutdated: false,
              path: 'a.ts',
              line: 3,
              originalLine: 3,
              comments: {
                nodes: [
                  {
                    author: { login: 'owner' },
                    body: 'fix',
                    url: 'https://example.test/1',
                    createdAt: '2026-12-20T12:00:00Z',
                  },
                ],
              },
            },
          ]),
          createReviewThreadPage([
            {
              id: 'PRRT_2',
              isResolved: true,
              isOutdated: true,
              path: 'b.ts',
              line: null,
              originalLine: 7,
              comments: {
                nodes: [
                  { author: null, body: 'gone', url: 'https://example.test/2', createdAt: 'x' },
                ],
              },
            },
          ]),
        ],
      },
    ]);

    expect(await createGh({ run }).listReviewThreads(120)).toEqual([
      {
        id: 'PRRT_1',
        isResolved: false,
        isOutdated: false,
        path: 'a.ts',
        line: 3,
        commentList: [
          {
            login: 'owner',
            body: 'fix',
            url: 'https://example.test/1',
            createdAt: '2026-12-20T12:00:00Z',
          },
        ],
      },
      {
        id: 'PRRT_2',
        isResolved: true,
        isOutdated: true,
        path: 'b.ts',
        line: 7,
        commentList: [{ login: null, body: 'gone', url: 'https://example.test/2', createdAt: 'x' }],
      },
    ]);

    const [{ argList }] = callList;

    expect(argList.slice(0, 4)).toEqual(['api', 'graphql', '--paginate', '--slurp']);
    expect(argList.slice(6)).toEqual([
      '-F',
      'owner={owner}',
      '-F',
      'repo={repo}',
      '-F',
      'number=120',
    ]);
    expect(argList[5]).toMatch(/reviewThreads\(first: 100, after: \$endCursor\)/);
    expect(argList[5]).toMatch(/pageInfo \{ hasNextPage endCursor \}/);
  });

  it('reads the required check contexts from the branch rules', async () => {
    const { run, callList } = createRunner([
      {
        stdout: [
          [
            { type: 'deletion' },
            {
              type: 'required_status_checks',
              parameters: { required_status_checks: [{ context: 'lint' }, { context: 'test' }] },
            },
          ],
        ],
      },
    ]);

    expect(await createGh({ run }).getRequiredCheckList('main')).toEqual(['lint', 'test']);
    expect(callList[0].argList.at(-1)).toBe(
      'repos/{owner}/{repo}/rules/branches/main?per_page=100',
    );
  });

  it('escapes a branch prefix for the URL and keeps its slashes', async () => {
    const { run, callList } = createRunner([{ stdout: [{ ref: 'refs/heads/a#b%/12/x' }] }]);

    expect(await createGh({ run }).listMatchingBranches('a#b%/12/')).toEqual(['a#b%/12/x']);
    expect(callList[0].argList.at(-1)).toContain('/git/matching-refs/heads/a%23b%25/12/');
  });

  it('finds the push time of the head SHA in the branch activity', async () => {
    const pull = {
      head: { sha: 'new', ref: 'TOOLS-1/x', repo: { full_name: 'o/r' } },
      base: { repo: { full_name: 'o/r' } },
    };
    const { run, callList } = createRunner([
      {
        stdout: [
          { after: 'new', timestamp: '2026-12-20T12:00:00Z' },
          { after: 'old', timestamp: '2026-12-20T11:00:00Z' },
        ],
      },
    ]);

    expect(await createGh({ run }).getHeadPushedAt(pull)).toBe('2026-12-20T12:00:00Z');
    expect(callList[0].argList).toEqual([
      'api',
      'repos/{owner}/{repo}/activity?ref=refs%2Fheads%2FTOOLS-1%2Fx&per_page=30',
    ]);
  });

  it('returns no push time for a fork head or an unknown SHA', async () => {
    const forkPull = {
      head: { sha: 'new', ref: 'x', repo: { full_name: 'mallory/r' } },
      base: { repo: { full_name: 'o/r' } },
    };
    const samePull = { ...forkPull, head: { ...forkPull.head, repo: { full_name: 'o/r' } } };
    const { run, callList } = createRunner([{ stdout: [{ after: 'other', timestamp: 't' }] }]);
    const gh = createGh({ run });

    expect(await gh.getHeadPushedAt(forkPull)).toBeNull();
    expect(callList).toHaveLength(0);
    expect(await gh.getHeadPushedAt(samePull)).toBeNull();
  });

  it('throws GhError and recognises a 404', async () => {
    const { run } = createRunner([{ exitCode: 1, stderr: 'gh: Not Found (HTTP 404)' }]);
    const ghError = await createGh({ run })
      .getIssue(999)
      .catch((error) => error);

    expect(ghError).toBeInstanceOf(GhError);
    expect(ghError.isNotFound).toBe(true);
    expect(ghError.exitCode).toBe(EXIT_CODE.FAILURE);
  });
});

describe('createGh writes', () => {
  it('sends the JSON body on stdin', async () => {
    const { run, callList } = createRunner([{ stdout: { id: 7 } }, {}, {}]);
    const gh = createGh({ run });

    expect(await gh.createComment(12, 'hello')).toEqual({ id: 7 });
    await gh.addLabels(12, ['in progress']);
    await gh.removeLabel(12, 'needs human');

    expect(callList).toEqual([
      {
        argList: [
          'api',
          '--method',
          'POST',
          'repos/{owner}/{repo}/issues/12/comments',
          '--input',
          '-',
        ],
        input: '{"body":"hello"}',
      },
      {
        argList: [
          'api',
          '--method',
          'POST',
          'repos/{owner}/{repo}/issues/12/labels',
          '--input',
          '-',
        ],
        input: '{"labels":["in progress"]}',
      },
      {
        argList: [
          'api',
          '--method',
          'DELETE',
          'repos/{owner}/{repo}/issues/12/labels/needs%20human',
        ],
        input: undefined,
      },
    ]);
  });

  it('records writes instead of running them in dry-run mode, and still reads', async () => {
    const { run, callList } = createRunner([{ stdout: { number: 12 } }]);
    const gh = createGh({ run, dryRun: true });

    expect(await gh.getIssue(12)).toEqual({ number: 12 });
    expect(await gh.createComment(12, 'hello')).toEqual({
      id: DRY_RUN_COMMENT_ID,
      body: 'hello',
      dryRun: true,
    });
    await gh.deleteComment(5);
    await gh.updateLabel('bug', { name: 'bug', color: 'd73a4a', description: 'x' });

    expect(callList).toHaveLength(1);
    expect(gh.plannedCallList).toEqual([
      {
        command: [
          'gh',
          'api',
          '--method',
          'POST',
          'repos/{owner}/{repo}/issues/12/comments',
          '--input',
          '-',
        ],
        input: { body: 'hello' },
      },
      { command: ['gh', 'api', '--method', 'DELETE', 'repos/{owner}/{repo}/issues/comments/5'] },
      {
        command: [
          'gh',
          'api',
          '--method',
          'PATCH',
          'repos/{owner}/{repo}/labels/bug',
          '--input',
          '-',
        ],
        input: { new_name: 'bug', color: 'd73a4a', description: 'x' },
      },
    ]);
  });
});

describe('createGh pulls and merge', () => {
  it('lists open pulls oldest first', async () => {
    const { run, callList } = createRunner([{ stdout: [[{ number: 3 }]] }]);

    expect(await createGh({ run }).listOpenPulls()).toEqual([{ number: 3 }]);
    expect(callList[0].argList.at(-1)).toBe(
      'repos/{owner}/{repo}/pulls?state=open&sort=created&direction=asc&per_page=100',
    );
  });

  it('lists the most recently updated closed pulls, one page', async () => {
    const { run, callList } = createRunner([{ stdout: [{ number: 5, merged_at: null }] }]);

    expect(await createGh({ run }).listRecentClosedPulls()).toEqual([
      { number: 5, merged_at: null },
    ]);
    expect(callList[0].argList).toEqual([
      'api',
      'repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100',
    ]);
  });

  it('squash-merges at the given head SHA through gh pr merge', async () => {
    const callList = [];
    const run = async (call) => {
      callList.push(call);

      return { exitCode: 0, stdout: 'merged\n', stderr: '' };
    };

    expect(await createGh({ run }).mergePull({ number: 7, headSha: 'abc' })).toBe('merged');
    expect(callList).toEqual([
      { argList: ['pr', 'merge', '7', '--squash', '--match-head-commit', 'abc'] },
    ]);
  });

  it('starts the checks of a pull request again by closing and reopening it (T-153)', async () => {
    const { run, callList } = createRunner([{ stdout: {} }, { stdout: {} }]);

    await createGh({ run }).restartPullChecks(7);

    expect(callList.map(({ argList, input }) => [argList[3], input])).toEqual([
      ['repos/{owner}/{repo}/pulls/7', JSON.stringify({ state: 'closed' })],
      ['repos/{owner}/{repo}/pulls/7', JSON.stringify({ state: 'open' })],
    ]);
  });

  it('reopens again when the first try is lost, so no pull request stays closed', async () => {
    const stateList = [];
    const run = async ({ input }) => {
      stateList.push(JSON.parse(input).state);

      return stateList.length === 2
        ? { exitCode: 1, stdout: '', stderr: 'HTTP 502' }
        : { exitCode: 0, stdout: '{}', stderr: '' };
    };

    await createGh({ run }).restartPullChecks(7);

    expect(stateList).toEqual(['closed', 'open', 'open']);
  });

  it('opens the pull request also when the answer to the close is lost', async () => {
    const stateList = [];
    const run = async ({ input }) => {
      stateList.push(JSON.parse(input).state);

      return stateList.length === 1
        ? { exitCode: 1, stdout: '', stderr: 'HTTP 502' }
        : { exitCode: 0, stdout: '{}', stderr: '' };
    };

    await createGh({ run }).restartPullChecks(7);

    expect(stateList).toEqual(['closed', 'open']);
  });

  it('reads the runs of a head, the commits since a time and their paths', async () => {
    const { run, callList } = createRunner([
      { stdout: [{ workflow_runs: [{ workflow_id: 1 }] }, { workflow_runs: [] }] },
      { stdout: [[{ sha: 'abc' }], [{ sha: 'def' }]] },
      {
        stdout: [
          { files: [{ filename: 'b.ts', previous_filename: 'a.ts' }] },
          { files: [{ filename: 'c' }] },
        ],
      },
    ]);
    const gh = createGh({ run });

    expect(await gh.listPullRequestRuns('abc')).toEqual([{ workflow_id: 1 }]);
    expect(await gh.listCommitShasSince({ branch: 'main', since: '2026-12-28T05:00:00Z' })).toEqual(
      ['abc', 'def'],
    );
    expect(await gh.listCommitPaths('abc')).toEqual(['b.ts', 'a.ts', 'c']);
    expect(callList.map(({ argList }) => argList.at(-1))).toEqual([
      'repos/{owner}/{repo}/actions/runs?head_sha=abc&event=pull_request&per_page=100',
      'repos/{owner}/{repo}/commits?sha=main&since=2026-12-28T05:00:00Z&per_page=100',
      'repos/{owner}/{repo}/commits/abc?per_page=100',
    ]);
  });

  it('throws GhError when the merge is refused', async () => {
    const gh = createGh({ run: runRefusedMerge });

    await expect(gh.mergePull({ number: 7, headSha: 'abc' })).rejects.toThrow(GhError);
  });

  it('closes an issue as completed', async () => {
    const { run, callList } = createRunner([{ stdout: { number: 4 } }]);

    await createGh({ run }).closeIssue(4);

    expect(callList).toEqual([
      {
        argList: ['api', '--method', 'PATCH', 'repos/{owner}/{repo}/issues/4', '--input', '-'],
        input: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
      },
    ]);
  });

  it('plans the merge and the close in dry-run mode', async () => {
    const { run, callList } = createRunner([]);
    const gh = createGh({ run, dryRun: true });

    await gh.mergePull({ number: 7, headSha: 'abc' });
    await gh.closeIssue(4);

    expect(callList).toEqual([]);
    expect(gh.plannedCallList).toEqual([
      { command: ['gh', 'pr', 'merge', '7', '--squash', '--match-head-commit', 'abc'] },
      {
        command: [
          'gh',
          'api',
          '--method',
          'PATCH',
          'repos/{owner}/{repo}/issues/4',
          '--input',
          '-',
        ],
        input: { state: 'closed', state_reason: 'completed' },
      },
    ]);
  });
});

describe('createGh pull body (T-77)', () => {
  it('patches the body of a pull request, or plans it in dry-run mode', async () => {
    const { run, callList } = createRunner([{ stdout: { number: 9 } }]);

    await createGh({ run }).updatePullBody(9, 'new body');

    const dryRunGh = createGh({ run, dryRun: true });

    expect(await dryRunGh.updatePullBody(9, 'planned')).toEqual({
      number: 9,
      body: 'planned',
      dryRun: true,
    });
    expect(callList).toEqual([
      {
        argList: ['api', '--method', 'PATCH', 'repos/{owner}/{repo}/pulls/9', '--input', '-'],
        input: JSON.stringify({ body: 'new body' }),
      },
    ]);
    expect(dryRunGh.plannedCallList).toHaveLength(1);
  });
});

describe('createIssue', () => {
  it('creates an issue with its labels in one call', async () => {
    const { run, callList } = createRunner([{ stdout: { number: 12 } }]);

    await createGh({ run }).createIssue({ title: 'T', body: 'B', labelList: ['story'] });

    expect(callList[0].argList).toEqual([
      'api',
      '--method',
      'POST',
      'repos/{owner}/{repo}/issues',
      '--input',
      '-',
    ]);
    expect(JSON.parse(callList[0].input)).toEqual({ title: 'T', body: 'B', labels: ['story'] });
  });
});

describe('closeIssue', () => {
  it('closes an issue for the reason it is given', async () => {
    const { run, callList } = createRunner([{ stdout: { number: 4 } }]);

    await createGh({ run }).closeIssue(4, { reason: 'not_planned' });

    expect(JSON.parse(callList[0].input)).toEqual({
      state: 'closed',
      state_reason: 'not_planned',
    });
  });
});

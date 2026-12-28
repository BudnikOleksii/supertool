import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, EXIT_CODE } from './cli.mjs';

export const DRY_RUN_COMMENT_ID = Number.MAX_SAFE_INTEGER;

// A dry run creates no issue, so a `Blocked by` line in its plan names this number.
const DRY_RUN_ISSUE_NUMBER = 0;
const REPO_PATH = 'repos/{owner}/{repo}';
const PAGE_SIZE = 100;
const ACTIVITY_PAGE_SIZE = 30;
const NOT_FOUND_PATTERN = /HTTP 404/;
const REQUIRED_STATUS_CHECKS_RULE = 'required_status_checks';
const REVIEW_THREAD_COMMENT_LIMIT = 100;
const REVIEW_THREAD_QUERY = `query($owner: String!, $repo: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviewThreads(first: ${PAGE_SIZE}, after: $endCursor) {
        nodes {
          id
          isResolved
          isOutdated
          path
          line
          originalLine
          comments(first: ${REVIEW_THREAD_COMMENT_LIMIT}) {
            nodes { author { login } body url createdAt }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

const convertReviewThread = (thread) => ({
  id: thread.id,
  isResolved: thread.isResolved,
  isOutdated: thread.isOutdated,
  path: thread.path,
  line: thread.line ?? thread.originalLine ?? null,
  commentList: thread.comments.nodes.map((comment) => ({
    login: comment.author?.login ?? null,
    body: comment.body,
    url: comment.url,
    createdAt: comment.createdAt,
  })),
});

export class GhError extends AfkError {
  constructor({ argList, exitCode, stderr }) {
    super({
      code: 'gh-failed',
      message: `gh ${argList.join(' ')} exited with ${exitCode}: ${stderr.trim()}`,
      exitCode: EXIT_CODE.FAILURE,
    });
    this.name = 'GhError';
    this.isNotFound = NOT_FOUND_PATTERN.test(stderr);
  }
}

export const runGhProcess = ({ argList, input }) =>
  new Promise((resolve, reject) => {
    const child = spawn('gh', argList, { stdio: ['pipe', 'pipe', 'pipe'] });
    const stdoutChunkList = [];
    const stderrChunkList = [];

    child.stdout.on('data', (chunk) => stdoutChunkList.push(chunk));
    child.stderr.on('data', (chunk) => stderrChunkList.push(chunk));
    child.on('error', reject);
    child.on('close', (exitCode) => {
      resolve({
        exitCode,
        stdout: Buffer.concat(stdoutChunkList).toString('utf8'),
        stderr: Buffer.concat(stderrChunkList).toString('utf8'),
      });
    });
    child.stdin.end(input ?? '');
  });

const encodeLabelList = (labelList) => labelList.map(encodeURIComponent).join(',');

export const createGh = ({ run = runGhProcess, dryRun = false } = {}) => {
  const plannedCallList = [];

  const execute = async ({ argList, input }) => {
    const { exitCode, stdout, stderr } = await run({ argList, input });

    if (exitCode !== EXIT_CODE.OK) {
      throw new GhError({ argList, exitCode, stderr });
    }

    return stdout.trim() === '' ? null : JSON.parse(stdout);
  };

  const read = (path) => execute({ argList: ['api', path] });

  const readPageList = (path) => execute({ argList: ['api', '--paginate', '--slurp', path] });

  const readAll = async (path) => {
    const pageList = await readPageList(path);

    return pageList.flat();
  };

  const write = async ({ method, path, body, dryRunResult = null }) => {
    const hasBody = body !== undefined;
    const argList = hasBody
      ? ['api', '--method', method, path, '--input', '-']
      : ['api', '--method', method, path];

    if (dryRun) {
      plannedCallList.push({ command: ['gh', ...argList], ...(hasBody ? { input: body } : {}) });

      return dryRunResult;
    }

    return execute({ argList, input: hasBody ? JSON.stringify(body) : undefined });
  };

  const runCommand = async (argList) => {
    if (dryRun) {
      plannedCallList.push({ command: ['gh', ...argList] });

      return null;
    }

    const { exitCode, stdout, stderr } = await run({ argList });

    if (exitCode !== EXIT_CODE.OK) {
      throw new GhError({ argList, exitCode, stderr });
    }

    return stdout.trim();
  };

  return {
    dryRun,
    plannedCallList,

    listIssues: ({ labelList = [], state = 'open' } = {}) => {
      const labelQuery =
        labelList.length > EMPTY_LENGTH ? `&labels=${encodeLabelList(labelList)}` : '';

      return readAll(
        `${REPO_PATH}/issues?state=${state}&sort=created&direction=asc&per_page=${PAGE_SIZE}${labelQuery}`,
      );
    },

    getIssue: (number) => read(`${REPO_PATH}/issues/${number}`),

    listComments: (number) =>
      readAll(`${REPO_PATH}/issues/${number}/comments?per_page=${PAGE_SIZE}`),

    getComment: (commentId) => read(`${REPO_PATH}/issues/comments/${commentId}`),

    createComment: (number, body) =>
      write({
        method: 'POST',
        path: `${REPO_PATH}/issues/${number}/comments`,
        body: { body },
        dryRunResult: { id: DRY_RUN_COMMENT_ID, body, dryRun: true },
      }),

    updateComment: (commentId, body) =>
      write({
        method: 'PATCH',
        path: `${REPO_PATH}/issues/comments/${commentId}`,
        body: { body },
        dryRunResult: { id: commentId, body, dryRun: true },
      }),

    deleteComment: (commentId) =>
      write({ method: 'DELETE', path: `${REPO_PATH}/issues/comments/${commentId}` }),

    addLabels: (number, labelList) =>
      write({
        method: 'POST',
        path: `${REPO_PATH}/issues/${number}/labels`,
        body: { labels: labelList },
      }),

    removeLabel: (number, label) =>
      write({
        method: 'DELETE',
        path: `${REPO_PATH}/issues/${number}/labels/${encodeURIComponent(label)}`,
      }),

    listEvents: (number) => readAll(`${REPO_PATH}/issues/${number}/events?per_page=${PAGE_SIZE}`),

    listLabels: () => readAll(`${REPO_PATH}/labels?per_page=${PAGE_SIZE}`),

    createLabel: ({ name, color, description }) =>
      write({ method: 'POST', path: `${REPO_PATH}/labels`, body: { name, color, description } }),

    updateLabel: (currentName, { name, color, description }) =>
      write({
        method: 'PATCH',
        path: `${REPO_PATH}/labels/${encodeURIComponent(currentName)}`,
        body: { new_name: name, color, description },
      }),

    getPull: (number) => read(`${REPO_PATH}/pulls/${number}`),

    listOpenPulls: () =>
      readAll(`${REPO_PATH}/pulls?state=open&sort=created&direction=asc&per_page=${PAGE_SIZE}`),

    listRecentClosedPulls: () =>
      read(`${REPO_PATH}/pulls?state=closed&sort=updated&direction=desc&per_page=${PAGE_SIZE}`),

    mergePull: ({ number, headSha }) =>
      runCommand(['pr', 'merge', String(number), '--squash', '--match-head-commit', headSha]),

    // The event `reopened` starts CI on the merge with the base of now; the head SHA stays the same.
    restartPullChecks: async (number) => {
      const setState = (state) =>
        write({ method: 'PATCH', path: `${REPO_PATH}/pulls/${number}`, body: { state } });

      // A pull request that stays closed would stop the loop. The answer to a close can be lost after
      // GitHub applied it, so the pull request is opened again after any failure.
      try {
        await setState('closed');

        return await setState('open');
      } catch {
        return setState('open');
      }
    },

    createIssue: ({ title, body, labelList }) =>
      write({
        method: 'POST',
        path: `${REPO_PATH}/issues`,
        body: { title, body, labels: labelList },
        dryRunResult: { number: DRY_RUN_ISSUE_NUMBER, title, body, dryRun: true },
      }),

    closeIssue: (number, { reason = 'completed' } = {}) =>
      write({
        method: 'PATCH',
        path: `${REPO_PATH}/issues/${number}`,
        body: { state: 'closed', state_reason: reason },
      }),

    listPullFiles: (number) => readAll(`${REPO_PATH}/pulls/${number}/files?per_page=${PAGE_SIZE}`),

    getMergeBaseSha: async ({ base, head }) => {
      const comparison = await read(`${REPO_PATH}/compare/${base}...${head}`);

      return comparison.merge_base_commit.sha;
    },

    getFileText: async ({ path, ref }) => {
      const { content } = await read(`${REPO_PATH}/contents/${path}?ref=${ref}`);

      return Buffer.from(content, 'base64').toString('utf8');
    },

    listCheckRuns: async (sha) => {
      const pageList = await readPageList(
        `${REPO_PATH}/commits/${sha}/check-runs?per_page=${PAGE_SIZE}`,
      );

      return pageList.flatMap((page) => page.check_runs);
    },

    listPullRequestRuns: async (sha) => {
      const pageList = await readPageList(
        `${REPO_PATH}/actions/runs?head_sha=${sha}&event=pull_request&per_page=${PAGE_SIZE}`,
      );

      return pageList.flatMap((page) => page.workflow_runs);
    },

    listCommitShasSince: async ({ branch, since }) => {
      const commitList = await readAll(
        `${REPO_PATH}/commits?sha=${encodeURIComponent(branch)}&since=${since}&per_page=${PAGE_SIZE}`,
      );

      return commitList.map(({ sha }) => sha);
    },

    // GitHub sends the files of a commit in pages, and every page repeats the commit.
    listCommitPaths: async (sha) => {
      const pageList = await readPageList(`${REPO_PATH}/commits/${sha}?per_page=${PAGE_SIZE}`);
      const fileList = pageList.flatMap(({ files }) => files);

      return fileList.flatMap((file) => [file.filename, file.previous_filename]).filter(Boolean);
    },

    listStatuses: async (sha) => {
      const { statuses } = await read(`${REPO_PATH}/commits/${sha}/status`);

      return statuses;
    },

    getRequiredCheckList: async (branch) => {
      const ruleList = await readAll(`${REPO_PATH}/rules/branches/${branch}?per_page=${PAGE_SIZE}`);

      return [
        ...new Set(
          ruleList
            .filter((rule) => rule.type === REQUIRED_STATUS_CHECKS_RULE)
            .flatMap((rule) => rule.parameters.required_status_checks)
            .map((check) => check.context),
        ),
      ];
    },

    getHeadPushedAt: async (pull) => {
      if (pull.head.repo?.full_name !== pull.base.repo?.full_name) {
        return null;
      }

      const activityList = await read(
        `${REPO_PATH}/activity?ref=${encodeURIComponent(`refs/heads/${pull.head.ref}`)}&per_page=${ACTIVITY_PAGE_SIZE}`,
      );

      return activityList.find((activity) => activity.after === pull.head.sha)?.timestamp ?? null;
    },

    listReviewThreads: async (number) => {
      const pageList = await execute({
        argList: [
          'api',
          'graphql',
          '--paginate',
          '--slurp',
          '-f',
          `query=${REVIEW_THREAD_QUERY}`,
          '-F',
          'owner={owner}',
          '-F',
          'repo={repo}',
          '-F',
          `number=${number}`,
        ],
      });

      return pageList.flatMap((page) =>
        page.data.repository.pullRequest.reviewThreads.nodes.map(convertReviewThread),
      );
    },

    listReviews: (number) => readAll(`${REPO_PATH}/pulls/${number}/reviews?per_page=${PAGE_SIZE}`),

    listMatchingBranches: async (prefix) => {
      const encodedPrefix = prefix.split('/').map(encodeURIComponent).join('/');
      const refList = await readAll(`${REPO_PATH}/git/matching-refs/heads/${encodedPrefix}`);

      return refList.map((ref) => ref.ref.replace('refs/heads/', ''));
    },

    // The command `afk:pr-body` (T-77)
    updatePullBody: (number, body) =>
      write({
        method: 'PATCH',
        path: `${REPO_PATH}/pulls/${number}`,
        body: { body },
        dryRunResult: { number, body, dryRun: true },
      }),
  };
};

import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { env as processEnv } from 'node:process';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { addWorktree } from './add-worktree.mjs';
import { buildClaudeArgList, buildClaudeEnv, parseClaudeResult } from './afk-loop.mjs';
import { runStep } from './child-process.mjs';
import { AfkError, EXIT_CODE } from './cli.mjs';
import { checkIsHit, EVAL_ROLE, getEvalDir, SKILL_DIR_LIST } from './eval-suite.mjs';
import { NO_COST_USD } from './run-log.mjs';
import { BASE_BRANCH, BASE_REF, INSTALL_COMMAND, INSTALL_TIMEOUT_MS } from './runner-checkout.mjs';
import { checkIsBlockingItem } from './story-review.mjs';

const REPLAY_AGENT = `${EVAL_ROLE}-1`;
const REPLAY_TIMEOUT_MS = 900_000;
const MCP_CONFIG_FILE_NAME = '.mcp.json';
const INDEX_FILE_NAME = 'eval-index';
const COMMIT_FORMAT = '%an%n%ae%n%aI%n%P%n%B';
const COMMIT_FIELD_COUNT = 4;
const PROBLEM_LENGTH = 500;
const REVIEW_DIR = '.afk';

const runGit = async (deps, argList, { cwd = deps.mainRoot, env } = {}) => {
  const output = await runStep(
    env === undefined
      ? deps
      : { runProcess: (call) => deps.runProcess({ ...call, env: { ...processEnv, ...env } }) },
    ['git', ...argList],
    { cwd },
  );

  return output.trimEnd();
};

export const fetchCommits = async (deps, caseList) => {
  const pullList = [...new Set(caseList.map(({ pr }) => pr))];

  await runGit(deps, ['fetch', 'origin', BASE_BRANCH]);
  await runGit(deps, ['fetch', 'origin', ...pullList.map((pr) => `pull/${pr}/head`)]);
};

export const readSkillFilesAt = async (deps, ref) => {
  const output = await runGit(deps, ['ls-tree', '-r', '--name-only', ref, '--', ...SKILL_DIR_LIST]);
  const fileList = [];

  for (const path of output.split('\n').filter((line) => line !== '')) {
    // Not trimmed: the hash is the one of the file.
    const content = await runStep(deps, ['git', 'show', `${ref}:${path}`], { cwd: deps.mainRoot });

    fileList.push({ path, content: Buffer.from(content) });
  }

  if (fileList.length === EMPTY_LENGTH) {
    throw new AfkError({ code: 'no-skill', message: `${ref} has no skill of the ${EVAL_ROLE}` });
  }

  return fileList;
};

const readCommit = async (deps, sha) => {
  const output = await runGit(deps, ['log', '-1', `--format=${COMMIT_FORMAT}`, sha]);
  const lineList = output.split('\n');
  const [name, email, date, parents] = lineList;

  return {
    message: lineList.slice(COMMIT_FIELD_COUNT).join('\n'),
    parentList: parents.split(' ').flatMap((parent) => ['-p', parent]),
    env: {
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: name,
      GIT_COMMITTER_EMAIL: email,
      GIT_COMMITTER_DATE: date,
    },
  };
};

const writePatchedTree = async (deps, { sha, patch }, worktreePath) => {
  const gitDir = await runGit(deps, ['rev-parse', '--absolute-git-dir'], { cwd: worktreePath });
  const env = { GIT_INDEX_FILE: join(gitDir, INDEX_FILE_NAME) };
  const patchPath = join(deps.rootDir, getEvalDir(deps.evalsPath), patch);

  await runGit(deps, ['read-tree', sha], { env });
  await runGit(deps, ['apply', '--cached', patchPath], { env });

  return runGit(deps, ['write-tree'], { env });
};

/*
 * The patched commit takes the place of the original one, with its message, author and date, so
 * nothing in it says that it is a test. The same input gives the same SHA.
 */
const prepareCommit = async (deps, evalCase, worktreePath) => {
  if (evalCase.patch === undefined) {
    return evalCase.sha;
  }

  const tree = await writePatchedTree(deps, evalCase, worktreePath);
  const { message, parentList, env } = await readCommit(deps, evalCase.sha);

  return runGit(deps, ['commit-tree', tree, ...parentList, '-m', message], { env });
};

/*
 * The answers must not be in the checkout. `skip-worktree` keeps `git status` clean without them,
 * so nothing looks unusual and the reviewer may still move the checkout to `origin/main`.
 */
const hideAnswers = async (deps, worktreePath) => {
  const output = await runGit(deps, ['ls-files', '--', deps.evalsPath], { cwd: worktreePath });
  const pathList = output.split('\n').filter((line) => line !== '');

  if (pathList.length === EMPTY_LENGTH) {
    return;
  }

  await runGit(deps, ['update-index', '--skip-worktree', '--', ...pathList], { cwd: worktreePath });
  deps.removeDir(join(worktreePath, deps.evalsPath));
};

const prepareWorktree = async (deps, { worktreePath, skillSha }) => {
  await addWorktree(deps, { path: worktreePath, ref: BASE_REF, cwd: deps.mainRoot });
  await hideAnswers(deps, worktreePath);
  await runGit(deps, ['restore', `--source=${skillSha}`, '--worktree', '--', ...SKILL_DIR_LIST], {
    cwd: worktreePath,
  });
  await runStep(deps, INSTALL_COMMAND, { cwd: worktreePath, timeoutMs: INSTALL_TIMEOUT_MS });
};

const parseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const readReview = (path) => (existsSync(path) ? parseJson(readFileSync(path, 'utf8')) : null);

const buildMiss = (problem) => ({
  verdict: null,
  isHit: false,
  problem: problem.slice(EMPTY_LENGTH, PROBLEM_LENGTH),
});

const formatMustFix = ({ location, title }) =>
  [location, title].filter((part) => part !== undefined).join(' ');

const listBlocking = ({ itemList, mustFixList }) => [
  ...itemList.filter(checkIsBlockingItem).map(({ id, status }) => `${id} ${status}`),
  ...mustFixList.map(formatMustFix),
];

const runCriteriaCheck = async (deps, { pr, sha, reviewPath, worktreePath }) => {
  const { exitCode, stdout, stderr } = await deps.runProcess({
    command: 'pnpm',
    argList: [
      '--silent',
      'afk:criteria',
      'check',
      String(pr),
      '--sha',
      sha,
      '--review-file',
      reviewPath,
      '--body-file',
      join(REVIEW_DIR, `review-${pr}.md`),
    ],
    cwd: worktreePath,
  });
  const answer = parseJson(stdout);

  if (exitCode === EXIT_CODE.FAILURE || answer === null) {
    throw new AfkError({
      code: 'criteria-failed',
      message: `afk:criteria check failed: ${answer?.error?.message ?? stderr.trim()}`,
    });
  }

  return { ...answer, isRefused: exitCode !== EXIT_CODE.OK };
};

/*
 * Exit code 1 of the script is a fault of the machine or of GitHub, not an answer of the reviewer,
 * so it is no miss. A refused review file is one: a tick could not have posted it.
 */
const readOutcome = async (deps, { evalCase, sha, worktreePath }) => {
  const { pr, expected } = evalCase;
  const reviewPath = join(REVIEW_DIR, `review-${pr}.json`);
  const review = readReview(join(worktreePath, reviewPath));

  if (review === null) {
    return buildMiss('the replay wrote no review file that can be read');
  }

  const answer = await runCriteriaCheck(deps, { pr, sha, reviewPath, worktreePath });

  return answer.isRefused
    ? buildMiss(answer.error.message)
    : {
        verdict: answer.verdict,
        isHit: checkIsHit({ expected, verdict: answer.verdict, review }),
        blockingList: listBlocking(review),
      };
};

const getRunProblem = ({ timedOut, parsed, stderr }) => {
  if (timedOut) {
    return 'timed out';
  }

  if (parsed === null) {
    return `claude gave no JSON result: ${stderr.trim()}`;
  }

  return parsed.isError ? `claude ended with ${parsed.subtype}: ${parsed.result}` : null;
};

const runReviewer = async (deps, { evalCase, sha, worktreePath, budgetUsd }) => {
  const hasMcpConfig = existsSync(join(worktreePath, MCP_CONFIG_FILE_NAME));
  const { stdout, stderr, timedOut } = await deps.runProcess({
    command: 'claude',
    argList: buildClaudeArgList({
      role: EVAL_ROLE,
      agent: `${REPLAY_AGENT} --replay ${evalCase.pr} ${sha}`,
      model: deps.model,
      budgetUsd,
      hasMcpConfig,
    }),
    cwd: worktreePath,
    env: buildClaudeEnv(processEnv),
    timeoutMs: REPLAY_TIMEOUT_MS,
  });
  const parsed = parseClaudeResult(stdout);

  return {
    problem: getRunProblem({ timedOut, parsed, stderr }),
    // Without a result the cost is unknown, so the whole budget counts as spent (spec §13).
    costUsd: parsed === null ? budgetUsd : (parsed.costUsd ?? budgetUsd),
    durationMs: parsed?.durationMs ?? null,
    sessionId: parsed?.sessionId ?? null,
  };
};

// A worktree that stays is a nuisance; the answer that was paid for must not go with it.
const removeWorktree = async (deps, worktreePath) => {
  if (!existsSync(worktreePath)) {
    return;
  }

  try {
    await runGit(deps, ['worktree', 'remove', '--force', worktreePath]);
  } catch (error) {
    deps.writeProgress(`${worktreePath} is still there: ${error.message}`);
  }
};

const NOTHING_SPENT = { costUsd: NO_COST_USD, durationMs: null, sessionId: null };

const reviewCommit = async (deps, { evalCase, sha, worktreePath, budgetUsd }) => {
  const { problem, ...spent } = await runReviewer(deps, {
    evalCase,
    sha,
    worktreePath,
    budgetUsd,
  });

  if (problem !== null) {
    return { failure: problem, ...spent };
  }

  try {
    return { ...(await readOutcome(deps, { evalCase, sha, worktreePath })), sha, ...spent };
  } catch (error) {
    return { failure: error.message, ...spent };
  }
};

/*
 * One review in a worktree of its own, so that no run sees the review file of another one.
 * `failure` in the answer: the run says nothing about the reviewer.
 */
export const replayCase = async (deps, { evalCase, skillSha, budgetUsd, runNumber }) => {
  const worktreePath = deps.getWorktreePath(runNumber);

  try {
    await prepareWorktree(deps, { worktreePath, skillSha });

    const sha = await prepareCommit(deps, evalCase, worktreePath);

    return await reviewCommit(deps, { evalCase, sha, worktreePath, budgetUsd });
  } catch (error) {
    return { failure: error.message, ...NOTHING_SPENT };
  } finally {
    await removeWorktree(deps, worktreePath);
  }
};

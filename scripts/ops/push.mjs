import { execFileSync, spawnSync } from 'node:child_process';
import { argv, exit, stderr } from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

import { EMPTY_LENGTH, EXIT_CODE } from './changed-areas.mjs';
import { getPushDecision, runPushChecks } from './pre-push.mjs';
import { checkIsFreshStamp, getStampPath, readStamp, writeVerifiedStamp } from './push-stamp.mjs';

export const PUSH_REMOTE = 'origin';
export const PUSH_ATTEMPT_COUNT = 2;

const MAIN_BRANCH = 'main';
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REMOTE_SHA_FIELD_INDEX = 0;
const FIRST_ATTEMPT = 1;
const ATTEMPT_STEP = 1;

const log = (message) => stderr.write(`${message}\n`);

const readGit = (argumentList) =>
  execFileSync('git', argumentList, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

export const realGit = {
  getCurrentBranch: () => readGit(['branch', '--show-current']),
  getStatus: () => readGit(['status', '--porcelain']),
  getHeadSha: () => readGit(['rev-parse', 'HEAD']),
  getRemoteSha: (branch) =>
    readGit(['ls-remote', PUSH_REMOTE, `refs/heads/${branch}`]).split(/\s+/u)[
      REMOTE_SHA_FIELD_INDEX
    ] ?? '',
  push: (branch) =>
    spawnSync('git', ['push', '-u', PUSH_REMOTE, branch], { cwd: REPO_ROOT, stdio: 'inherit' })
      .status ?? EXIT_CODE.FAILURE,
};

export const findRefusal = ({ argumentList, branch, status }) => {
  if (argumentList.length > EMPTY_LENGTH) {
    return 'pnpm push takes no arguments: it pushes the current branch to origin';
  }

  if (branch === '') {
    return 'HEAD is detached; switch to the branch you want to push';
  }

  if (branch === MAIN_BRANCH) {
    return 'pushing to main is never allowed; open a PR';
  }

  if (status !== '') {
    return 'the working tree has uncommitted or untracked files; the checks would not test the pushed commit. Commit or remove them first';
  }

  return undefined;
};

const verifyHead = async ({ headSha, branch, stampPath, checks, write }) => {
  const { decide, runChecks } = checks;

  if (checkIsFreshStamp({ stamp: checks.readStamp(stampPath), sha: headSha, branch })) {
    write(`push: ${headSha} is already verified; contour and e2e not run again`);

    return EXIT_CODE.OK;
  }

  const exitCode = await runChecks({
    decision: decide({
      pushedRefList: [{ localSha: headSha }],
      remote: PUSH_REMOTE,
    }),
  });

  if (exitCode === EXIT_CODE.OK) {
    write(`push: ${headSha} verified; the pre-push hook will not run the checks again for it`);
  }

  return exitCode;
};

const pushUntilRemoteMatches = ({ git, branch, headSha, stampPath, writeStamp, write }) => {
  for (let attempt = FIRST_ATTEMPT; attempt <= PUSH_ATTEMPT_COUNT; attempt += ATTEMPT_STEP) {
    writeStamp({ stampPath, sha: headSha, branch });
    const exitCode = git.push(branch);

    if (exitCode === EXIT_CODE.OK && git.getRemoteSha(branch) === headSha) {
      write(`push: origin/${branch} is at ${headSha}`);

      return EXIT_CODE.OK;
    }

    write(`push: attempt ${attempt} did not leave origin/${branch} at ${headSha}`);
  }

  write('push: the push failed; run pnpm push again');

  return EXIT_CODE.FAILURE;
};

const verifyAndPush = async ({ git, branch, stampPath, checks, write }) => {
  const headSha = git.getHeadSha();
  const exitCode = await verifyHead({ headSha, branch, stampPath, checks, write });

  if (exitCode !== EXIT_CODE.OK) {
    write('push: not pushed, the checks did not pass');

    return exitCode;
  }

  return pushUntilRemoteMatches({
    git,
    branch,
    headSha,
    stampPath,
    writeStamp: checks.writeStamp,
    write,
  });
};

export const runPush = async ({
  argumentList,
  git = realGit,
  stampPath = getStampPath(REPO_ROOT),
  checks = {
    decide: getPushDecision,
    runChecks: runPushChecks,
    readStamp,
    writeStamp: writeVerifiedStamp,
  },
  write = log,
}) => {
  const branch = git.getCurrentBranch();
  const refusal = findRefusal({ argumentList, branch, status: git.getStatus() });

  if (refusal !== undefined) {
    write(`push: ${refusal}`);

    return EXIT_CODE.FAILURE;
  }

  return verifyAndPush({ git, branch, stampPath, checks, write });
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(await runPush({ argumentList: scriptArgumentList }));
}

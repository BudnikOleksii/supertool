import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv, execPath, exit, stderr } from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

import {
  EXIT_CODE,
  getDiffDecision,
  JOB,
  mergeJobDecisionList,
  prepareFullRunDecision,
} from './changed-areas.mjs';
import { checkIsVerifiedPush, getStampPath, readStamp, removeStamp } from './push-stamp.mjs';

const MAIN_BRANCH = 'main';
const DEFAULT_REMOTE = 'origin';
const DELETED_REF_PATTERN = /^0+$/u;
const STDIN_FILE_DESCRIPTOR = 0;
const REF_LINE_FIELD_COUNT = 4;
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const CONTOUR_SCRIPT_LIST = ['scripts/check-fixtures.mjs', 'scripts/check-architecture.mjs'];

export const parsePushedRefList = (input) =>
  input
    .split('\n')
    .map((line) => line.trim().split(/\s+/u))
    .filter((fieldList) => fieldList.length === REF_LINE_FIELD_COUNT)
    .map(([localRef, localSha, remoteRef, remoteSha]) => ({
      localRef,
      localSha,
      remoteRef,
      remoteSha,
    }))
    .filter(({ localSha }) => !DELETED_REF_PATTERN.test(localSha));

const getMergeBase = ({ remote, sha }) =>
  execFileSync('git', ['merge-base', `${remote}/${MAIN_BRANCH}`, sha], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

export const getPushDecision = ({
  pushedRefList,
  remote,
  findMergeBase = getMergeBase,
  decideDiff = getDiffDecision,
}) =>
  mergeJobDecisionList(
    pushedRefList.map(({ localSha }) => {
      try {
        const base = findMergeBase({ remote, sha: localSha });

        return decideDiff({ base, head: localSha });
      } catch {
        return prepareFullRunDecision(`no merge base with ${remote}/${MAIN_BRANCH}`);
      }
    }),
  );

const log = (message) => stderr.write(`${message}\n`);

const runNodeScript = (script) =>
  spawnSync(execPath, [script], { cwd: REPO_ROOT, stdio: ['ignore', stderr.fd, stderr.fd] })
    .status ?? EXIT_CODE.FAILURE;

export const runArchitectureContour = (runScript = runNodeScript) =>
  CONTOUR_SCRIPT_LIST.every((script) => runScript(script) === EXIT_CODE.OK)
    ? EXIT_CODE.OK
    : EXIT_CODE.FAILURE;

// The e2e suite is not here on purpose (T-138): the pull request runs it and blocks the merge.
export const runPushChecks = ({
  decision,
  runContourStep = runArchitectureContour,
  write = log,
}) => {
  const contour = decision.jobs[JOB.ARCH_CONTOUR];

  if (!contour.run) {
    write('pre-push: architecture contour skipped, no pushed change can affect it');

    return EXIT_CODE.OK;
  }

  write(`pre-push: running the architecture contour (${contour.reason})`);
  const exitCode = runContourStep();

  if (exitCode !== EXIT_CODE.OK) {
    write(
      'pre-push: push rejected, the architecture contour did not pass. By hand: pnpm lint:arch:fixtures && pnpm lint:arch',
    );
  }

  return exitCode;
};

const stampStore = {
  read: () => readStamp(getStampPath(REPO_ROOT)),
  consume: () => removeStamp(getStampPath(REPO_ROOT)),
};

export const main = ({
  argumentList,
  input,
  stamps = stampStore,
  decide = getPushDecision,
  runChecks = runPushChecks,
  write = log,
}) => {
  const [remote = DEFAULT_REMOTE] = argumentList;
  const pushedRefList = parsePushedRefList(input);
  const stamp = stamps.read();

  if (checkIsVerifiedPush({ pushedRefList, stamp })) {
    stamps.consume();
    write(`pre-push: ${stamp.sha} was verified by pnpm push; the contour is not run again`);

    return EXIT_CODE.OK;
  }

  return runChecks({ decision: decide({ pushedRefList, remote }) });
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(
    main({
      argumentList: scriptArgumentList,
      input: readFileSync(STDIN_FILE_DESCRIPTOR, 'utf8'),
    }),
  );
}

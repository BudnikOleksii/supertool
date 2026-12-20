import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv, execPath, exit, stderr } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  getChangedPathList,
  getJobDecision,
  JOB,
  mergeJobDecisionList,
  prepareFullRunDecision,
} from './changed-areas.mjs';

const MAIN_BRANCH = 'main';
const DEFAULT_REMOTE = 'origin';
const DELETED_REF_PATTERN = /^0+$/u;
const STDIN_FILE_DESCRIPTOR = 0;
const REF_LINE_FIELD_COUNT = 4;
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FAILURE_EXIT_CODE = 1;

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
  listChangedPaths = getChangedPathList,
}) =>
  mergeJobDecisionList(
    pushedRefList.map(({ localSha }) => {
      try {
        const base = findMergeBase({ remote, sha: localSha });

        return getJobDecision(listChangedPaths({ base, head: localSha }));
      } catch {
        return prepareFullRunDecision(`no merge base with ${remote}/${MAIN_BRANCH}`);
      }
    }),
  );

const log = (message) => stderr.write(`${message}\n`);

const runNodeScript = (script) =>
  spawnSync(execPath, [script], { cwd: REPO_ROOT, stdio: ['ignore', stderr.fd, stderr.fd] })
    .status ?? FAILURE_EXIT_CODE;

export const runArchitectureContour = (runScript = runNodeScript) =>
  CONTOUR_SCRIPT_LIST.every((script) => runScript(script) === 0) ? 0 : FAILURE_EXIT_CODE;

const runE2e = async () => {
  const { FLAG, runE2eSuite } = await import('./e2e-run.mjs');

  return runE2eSuite([FLAG.BUILD]);
};

export const runPushChecks = async ({
  decision,
  runContourStep = runArchitectureContour,
  runE2eStep = runE2e,
  write = log,
}) => {
  const contour = decision.jobs[JOB.ARCH_CONTOUR];
  const e2e = decision.jobs[JOB.E2E];

  if (contour.run) {
    write(`pre-push: running the architecture contour (${contour.reason})`);

    if (runContourStep() !== 0) {
      write(
        'pre-push: push rejected, the architecture contour did not pass. By hand: pnpm lint:arch:fixtures && pnpm lint:arch',
      );

      return FAILURE_EXIT_CODE;
    }
  } else {
    write('pre-push: architecture contour skipped, no pushed change can affect it');
  }

  if (!e2e.run) {
    write('pre-push: e2e skipped, no pushed change can affect the app');

    return 0;
  }

  write(`pre-push: running the e2e suite (${e2e.reason})`);
  const exitCode = await runE2eStep();

  if (exitCode !== 0) {
    write('pre-push: push rejected, the e2e suite did not pass');
  }

  return exitCode;
};

export const main = ({ argumentList, input }) => {
  const [remote = DEFAULT_REMOTE] = argumentList;

  return runPushChecks({
    decision: getPushDecision({ pushedRefList: parsePushedRefList(input), remote }),
  });
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(
    await main({ argumentList: argv.slice(2), input: readFileSync(STDIN_FILE_DESCRIPTOR, 'utf8') }),
  );
}

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv, exit, stderr } from 'node:process';
import { pathToFileURL } from 'node:url';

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

export const main = async ({ argumentList, input }) => {
  const [remote = DEFAULT_REMOTE] = argumentList;
  const decision = getPushDecision({ pushedRefList: parsePushedRefList(input), remote });
  const { run, reason } = decision.jobs[JOB.E2E];

  if (!run) {
    log('pre-push: e2e skipped, no pushed change can affect the app');

    return 0;
  }

  log(`pre-push: running the e2e suite (${reason})`);
  const { FLAG, runE2eSuite } = await import('./e2e-run.mjs');
  const exitCode = await runE2eSuite([FLAG.BUILD]);

  if (exitCode !== 0) {
    log('pre-push: push rejected, the e2e suite did not pass');
  }

  return exitCode;
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(
    await main({ argumentList: argv.slice(2), input: readFileSync(STDIN_FILE_DESCRIPTOR, 'utf8') }),
  );
}

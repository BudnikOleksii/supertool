import { EMPTY_LENGTH, getJobDecision, JOB } from '../ops/changed-areas.mjs';
import { FIRST_INDEX } from './constants.mjs';

export const MAIN_FRESHNESS_REASON = {
  RUNNING: 'ci-runs-again',
  MOVED: 'main-moved-after-ci',
};

const COMPLETED_STATUS = 'completed';

const checkIsCode = (pathList) => getJobDecision(pathList).jobs[JOB.TEST].run;

/*
 * CI of a pull request tests the merge of its head with the base of that moment, and a rerun keeps
 * that merge. So the creation time of a run says which base it knew, also after a rerun.
 */
const listLatestRunList = (workflowRunList) => {
  const latestByWorkflow = new Map();

  for (const run of workflowRunList) {
    const latest = latestByWorkflow.get(run.workflow_id);

    if (latest === undefined || Date.parse(run.created_at) > Date.parse(latest.created_at)) {
      latestByWorkflow.set(run.workflow_id, run);
    }
  }

  return [...latestByWorkflow.values()].toSorted(
    (left, right) => Date.parse(left.created_at) - Date.parse(right.created_at),
  );
};

// `testedAt: null` means that no workflow tests the pull request, so there is nothing to repeat.
export const readMainFreshness = async ({ gh }, { pull }) => {
  const latestRunList = listLatestRunList(await gh.listPullRequestRuns(pull.head.sha));
  const testedAt = latestRunList.at(FIRST_INDEX)?.created_at ?? null;
  const isRunning = latestRunList.some(({ status }) => status !== COMPLETED_STATUS);

  if (testedAt === null || isRunning) {
    return { testedAt, isRunning, newCodeCommitList: [] };
  }

  const shaList = await gh.listCommitShasSince({ branch: pull.base.ref, since: testedAt });
  const commitList = await Promise.all(
    shaList.map(async (sha) => ({ sha, isCode: checkIsCode(await gh.listCommitPaths(sha)) })),
  );

  return {
    testedAt,
    isRunning,
    newCodeCommitList: commitList.filter(({ isCode }) => isCode).map(({ sha }) => sha),
  };
};

export const checkIsMainFresh = ({ newCodeCommitList }) =>
  newCodeCommitList.length === EMPTY_LENGTH;

import { EMPTY_LENGTH, getJobDecision, JOB } from '../ops/changed-areas.mjs';
import { FIRST_INDEX } from './constants.mjs';

export const MAIN_FRESHNESS_REASON = {
  MOVED: 'main-moved-after-ci',
};

const checkIsCode = (pathList) => getJobDecision(pathList).jobs[JOB.TEST].run;

/*
 * CI of a pull request tests the merge of its head with the base of that moment, and a rerun keeps
 * that merge. So the creation time of a run says which base it knew, also after a rerun.
 */
const getTestedAt = (workflowRunList) => {
  const latestByWorkflow = new Map();

  for (const { workflow_id: workflowId, created_at: createdAt } of workflowRunList) {
    const latest = latestByWorkflow.get(workflowId);

    if (latest === undefined || Date.parse(createdAt) > Date.parse(latest)) {
      latestByWorkflow.set(workflowId, createdAt);
    }
  }

  return (
    [...latestByWorkflow.values()]
      .toSorted((left, right) => Date.parse(left) - Date.parse(right))
      .at(FIRST_INDEX) ?? null
  );
};

// `testedAt: null` means that no workflow tests the pull request, so there is nothing to repeat.
export const readMainFreshness = async ({ gh }, { pull }) => {
  const testedAt = getTestedAt(await gh.listPullRequestRuns(pull.head.sha));

  if (testedAt === null) {
    return { testedAt, newCodeCommitList: [] };
  }

  const shaList = await gh.listCommitShasSince({ branch: pull.base.ref, since: testedAt });
  const commitList = await Promise.all(
    shaList.map(async (sha) => ({ sha, isCode: checkIsCode(await gh.listCommitPaths(sha)) })),
  );

  return {
    testedAt,
    newCodeCommitList: commitList.filter(({ isCode }) => isCode).map(({ sha }) => sha),
  };
};

export const checkIsMainFresh = ({ newCodeCommitList }) =>
  newCodeCommitList.length === EMPTY_LENGTH;

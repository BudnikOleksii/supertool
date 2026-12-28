import { performance } from 'node:perf_hooks';

import { NEXT_INDEX_OFFSET, NOT_FOUND_INDEX } from '../../ops/changed-areas.mjs';
import { EXIT_CODE } from '../cli.mjs';
import { COUNT_STEP, FIRST_POSITION } from '../constants.mjs';
import { DRY_RUN_COMMENT_ID, GhError } from '../gh.mjs';

const { structuredClone } = globalThis;

const FIRST_COMMENT_ID = 1000;
const DEFAULT_REPO = 'owner-human/supertool';
const DEFAULT_BASE_BRANCH = 'main';
const SHA_LENGTH = 40;
export const MERGE_BASE_SHA = 'b'.repeat(SHA_LENGTH);
const DEFAULT_HEAD_SHA = 'a'.repeat(SHA_LENGTH);
const NO_READ_LAG_MS = 0;
const SINGLE_ITEM_COUNT = 1;
const OPEN_STATE = 'open';
const CLOSED_STATE = 'closed';
const ALL_STATES = 'all';

const createNotFoundError = (description) =>
  new GhError({
    argList: ['api', description],
    exitCode: EXIT_CODE.FAILURE,
    stderr: 'gh: Not Found (HTTP 404)',
  });

const checkIsSameName = (left, right) => left.toLowerCase() === right.toLowerCase();

const exportComment = ({ committedAtMs: _committedAtMs, issueNumber: _issueNumber, ...comment }) =>
  structuredClone(comment);

const createStore = () => ({
  issueMap: new Map(),
  pullMap: new Map(),
  commentList: [],
  eventMap: new Map(),
  repoLabelList: [],
  checkRunMap: new Map(),
  workflowRunMap: new Map(),
  mainCommitList: [],
  statusMap: new Map(),
  reviewThreadMap: new Map(),
  reviewMap: new Map(),
  requiredCheckList: [],
  branchList: [],
  fileTextMap: new Map(),
  writeList: [],
  nextCommentId: FIRST_COMMENT_ID,
  nextNumber: FIRST_POSITION,
});

const createStoreOperations = ({ store, now }) => {
  const getStoredIssue = (number) => {
    const issue = store.issueMap.get(number);

    if (issue === undefined) {
      throw createNotFoundError(`issues/${number}`);
    }

    return issue;
  };

  const recordEvent = ({ number, event, labelName, actorLogin, at }) => {
    const eventList = store.eventMap.get(number) ?? [];

    eventList.push({
      event,
      actor: { login: actorLogin },
      label: { name: labelName },
      created_at: at ?? now().toISOString(),
    });
    store.eventMap.set(number, eventList);
  };

  const applyLabel = ({ number, labelName, actorLogin, at }) => {
    const issue = getStoredIssue(number);

    if (issue.labels.some((label) => checkIsSameName(label.name, labelName))) {
      return;
    }

    issue.labels.push({ name: labelName });
    recordEvent({ number, event: 'labeled', labelName, actorLogin, at });
  };

  const insertComment = ({ number, actorLogin, body, createdAt }) => {
    const comment = {
      id: store.nextCommentId,
      issueNumber: number,
      user: { login: actorLogin },
      body,
      created_at: createdAt ?? now().toISOString(),
      committedAtMs: performance.now(),
    };

    store.nextCommentId += COUNT_STEP;
    store.commentList.push(comment);

    return comment;
  };

  const findComment = (commentId) => {
    const comment = store.commentList.find((candidate) => candidate.id === commentId);

    if (comment === undefined) {
      throw createNotFoundError(`issues/comments/${commentId}`);
    }

    return comment;
  };

  const closeStoredPull = (number, { merged }) => {
    const pull = store.pullMap.get(number);

    getStoredIssue(number).state = CLOSED_STATE;

    if (!merged) {
      return;
    }

    pull.merged = true;
    pull.mergedAt = now().toISOString();

    for (const closedNumber of pull.closesList ?? []) {
      getStoredIssue(closedNumber).state = CLOSED_STATE;
    }
  };

  return {
    getStoredIssue,
    recordEvent,
    applyLabel,
    insertComment,
    findComment,
    closeStoredPull,
  };
};

const createClient = ({
  store,
  operations,
  seedIssue,
  latency,
  readLagMs,
  actorLogin,
  dryRun = false,
}) => {
  const { getStoredIssue, recordEvent, applyLabel, insertComment, findComment, closeStoredPull } =
    operations;
  const plannedCallList = [];

  const write = async ({ call, argList, dryRunResult = null }, apply) => {
    if (dryRun) {
      plannedCallList.push({ call, argList });

      return dryRunResult;
    }

    await latency();

    const result = apply();

    store.writeList.push({ call, argList, actor: actorLogin });
    await latency();

    return result;
  };

  const read = async (apply) => {
    await latency();

    const result = structuredClone(apply());

    await latency();

    return result;
  };

  return {
    dryRun,
    plannedCallList,

    listIssues: ({ labelList = [], state = OPEN_STATE } = {}) =>
      read(() =>
        [...store.issueMap.values()]
          .filter(
            (issue) =>
              (state === ALL_STATES || issue.state === state) &&
              labelList.every((labelName) =>
                issue.labels.some((label) => checkIsSameName(label.name, labelName)),
              ),
          )
          .toSorted((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at)),
      ),

    getIssue: (number) => read(() => getStoredIssue(number)),

    listComments: (number) =>
      read(() =>
        store.commentList
          .filter(
            (comment) =>
              comment.issueNumber === number &&
              performance.now() - comment.committedAtMs >= readLagMs,
          )
          .map(exportComment),
      ),

    getComment: (commentId) => read(() => exportComment(findComment(commentId))),

    createComment: (number, body) =>
      write(
        {
          call: 'createComment',
          argList: [number, body],
          dryRunResult: { id: DRY_RUN_COMMENT_ID, body, dryRun: true },
        },
        () => {
          getStoredIssue(number);

          return exportComment(insertComment({ number, actorLogin, body }));
        },
      ),

    updateComment: (commentId, body) =>
      write(
        {
          call: 'updateComment',
          argList: [commentId, body],
          dryRunResult: { id: commentId, body, dryRun: true },
        },
        () => {
          const comment = findComment(commentId);

          comment.body = body;

          return exportComment(comment);
        },
      ),

    deleteComment: (commentId) =>
      write({ call: 'deleteComment', argList: [commentId] }, () => {
        store.commentList.splice(
          store.commentList.indexOf(findComment(commentId)),
          SINGLE_ITEM_COUNT,
        );

        return null;
      }),

    addLabels: (number, labelList) =>
      write({ call: 'addLabels', argList: [number, labelList] }, () => {
        for (const labelName of labelList) {
          applyLabel({ number, labelName, actorLogin });
        }

        return structuredClone(getStoredIssue(number).labels);
      }),

    removeLabel: (number, labelName) =>
      write({ call: 'removeLabel', argList: [number, labelName] }, () => {
        const issue = getStoredIssue(number);
        const index = issue.labels.findIndex((label) => checkIsSameName(label.name, labelName));

        if (index === NOT_FOUND_INDEX) {
          throw createNotFoundError(`issues/${number}/labels/${labelName}`);
        }

        issue.labels.splice(index, SINGLE_ITEM_COUNT);
        recordEvent({ number, event: 'unlabeled', labelName, actorLogin });

        return structuredClone(issue.labels);
      }),

    listEvents: (number) => read(() => store.eventMap.get(number) ?? []),

    listLabels: () => read(() => store.repoLabelList),

    createLabel: (label) =>
      write({ call: 'createLabel', argList: [label] }, () => {
        store.repoLabelList.push({ ...label });

        return label;
      }),

    updateLabel: (currentName, label) =>
      write({ call: 'updateLabel', argList: [currentName, label] }, () => {
        const index = store.repoLabelList.findIndex((candidate) =>
          checkIsSameName(candidate.name, currentName),
        );

        if (index === NOT_FOUND_INDEX) {
          throw createNotFoundError(`labels/${currentName}`);
        }

        store.repoLabelList[index] = { ...label };

        return label;
      }),

    getPull: (number) =>
      read(() => {
        const pull = store.pullMap.get(number);

        if (pull === undefined) {
          throw createNotFoundError(`pulls/${number}`);
        }

        const [mergeable] = pull.mergeableList;

        if (pull.mergeableList.length > SINGLE_ITEM_COUNT) {
          pull.mergeableList.shift();
        }

        const { number: _number, pull_request: _pullRequest, ...issue } = getStoredIssue(number);

        return {
          number,
          ...issue,
          ...pull,
          fileList: undefined,
          pushedAtBySha: undefined,
          closesList: undefined,
          merged_at: pull.mergedAt ?? null,
          mergedAt: undefined,
          mergeableList: undefined,
          mergeable,
        };
      }),

    listOpenPulls: () =>
      read(() =>
        [...store.pullMap.entries()]
          .filter(([number]) => getStoredIssue(number).state === OPEN_STATE)
          .map(([number, pull]) => ({
            number,
            title: getStoredIssue(number).title,
            labels: getStoredIssue(number).labels,
            created_at: getStoredIssue(number).created_at,
            html_url: getStoredIssue(number).html_url,
            user: getStoredIssue(number).user,
            head: pull.head,
            base: pull.base,
            draft: pull.draft,
          })),
      ),

    listRecentClosedPulls: () =>
      read(() =>
        [...store.pullMap.entries()]
          .filter(([number]) => getStoredIssue(number).state === CLOSED_STATE)
          .map(([number, pull]) => ({
            number,
            user: getStoredIssue(number).user,
            head: pull.head,
            base: pull.base,
            merged_at: pull.mergedAt ?? null,
          }))
          .toSorted(
            (left, right) =>
              Date.parse(right.merged_at ?? '') - Date.parse(left.merged_at ?? '') ||
              right.number - left.number,
          ),
      ),

    mergePull: ({ number, headSha }) =>
      write({ call: 'mergePull', argList: [number, headSha] }, () => {
        const pull = store.pullMap.get(number);

        if (pull === undefined || pull.head.sha !== headSha) {
          throw new GhError({
            argList: ['pr', 'merge', String(number)],
            exitCode: 1,
            stderr: 'head commit does not match',
          });
        }

        closeStoredPull(number, { merged: true });

        return 'merged';
      }),

    restartPullChecks: (number) =>
      write({ call: 'restartPullChecks', argList: [number] }, () => null),

    createIssue: ({ title, body, labelList }) =>
      write(
        {
          call: 'createIssue',
          argList: [{ title, body, labelList }],
          dryRunResult: { number: 0, title, body, dryRun: true },
        },
        () => {
          const number = seedIssue({ title, body, labelList });

          return structuredClone(getStoredIssue(number));
        },
      ),

    closeIssue: (number, { reason = 'completed' } = {}) =>
      write({ call: 'closeIssue', argList: [number] }, () => {
        Object.assign(getStoredIssue(number), { state: 'closed', state_reason: reason });

        return null;
      }),

    listPullFiles: (number) => read(() => store.pullMap.get(number)?.fileList ?? []),

    getMergeBaseSha: () => read(() => MERGE_BASE_SHA),

    getFileText: ({ path, ref }) =>
      read(() => {
        const text = store.fileTextMap.get(`${ref}:${path}`);

        if (text === undefined) {
          throw createNotFoundError(`contents/${path}?ref=${ref}`);
        }

        return text;
      }),

    listCheckRuns: (sha) => read(() => store.checkRunMap.get(sha) ?? []),

    listPullRequestRuns: (sha) => read(() => store.workflowRunMap.get(sha) ?? []),

    listCommitShasSince: ({ since }) =>
      read(() =>
        store.mainCommitList
          .filter(({ committedAt }) => Date.parse(committedAt) >= Date.parse(since))
          .map(({ sha }) => sha),
      ),

    listCommitPaths: (sha) =>
      read(() => store.mainCommitList.find((commit) => commit.sha === sha).pathList),

    listStatuses: (sha) => read(() => store.statusMap.get(sha) ?? []),

    getRequiredCheckList: () => read(() => store.requiredCheckList),

    getHeadPushedAt: (pull) =>
      read(() => {
        if (pull.head.repo.full_name !== pull.base.repo.full_name) {
          return null;
        }

        return store.pullMap.get(pull.number)?.pushedAtBySha[pull.head.sha] ?? null;
      }),

    listReviewThreads: (number) => read(() => store.reviewThreadMap.get(number) ?? []),

    listReviews: (number) => read(() => store.reviewMap.get(number) ?? []),

    listMatchingBranches: (prefix) =>
      read(() => store.branchList.filter((branch) => branch.startsWith(prefix))),

    // The command `afk:pr-body` (T-77)
    updatePullBody: (number, body) =>
      write(
        {
          call: 'updatePullBody',
          argList: [number, body],
          dryRunResult: { number, body, dryRun: true },
        },
        () => {
          if (!store.pullMap.has(number)) {
            throw createNotFoundError(`pulls/${number}`);
          }

          getStoredIssue(number).body = body;

          return { number, body };
        },
      ),
  };
};

const createSeeder = ({ store, operations, now, login, repo }) => {
  const { applyLabel, getStoredIssue, insertComment, recordEvent } = operations;

  const seedIssue = ({
    number = store.nextNumber,
    title = `Issue ${number}`,
    body = '',
    state = OPEN_STATE,
    authorLogin = login,
    labelList = [],
    labelActorLogin = login,
    createdAt = now().toISOString(),
    isPull = false,
  } = {}) => {
    store.issueMap.set(number, {
      number,
      title,
      body,
      state,
      user: { login: authorLogin },
      labels: [],
      created_at: createdAt,
      html_url: `https://github.com/${repo}/${isPull ? 'pull' : 'issues'}/${number}`,
      ...(isPull ? { pull_request: {} } : {}),
    });
    store.nextNumber = Math.max(store.nextNumber, number) + NEXT_INDEX_OFFSET;

    for (const labelName of labelList) {
      applyLabel({ number, labelName, actorLogin: labelActorLogin, at: createdAt });
    }

    return number;
  };

  const setHead = (number, { sha, pushedAt }) => {
    const pull = store.pullMap.get(number);

    pull.head.sha = sha;
    pull.pushedAtBySha[sha] = pushedAt;
  };

  const seedPull = ({
    headSha = DEFAULT_HEAD_SHA,
    headRef = 'TOOLS-1/feature',
    headPushedAt = now().toISOString(),
    fileNameList = ['apps/money-tracker/src/app/page.tsx'],
    isFork = false,
    draft = false,
    closesList = [],
    mergeableList = [true],
    ...issueFieldMap
  } = {}) => {
    const number = seedIssue({ ...issueFieldMap, isPull: true });

    store.issueMap.get(number).draft = draft;

    store.pullMap.set(number, {
      draft,
      head: {
        sha: headSha,
        ref: headRef,
        repo: { full_name: isFork ? 'mallory/supertool' : repo },
      },
      base: { ref: DEFAULT_BASE_BRANCH, repo: { full_name: repo } },
      fileList: fileNameList.map((filename) => ({ filename })),
      pushedAtBySha: { [headSha]: headPushedAt },
      closesList,
      mergeableList: [...mergeableList],
    });

    return number;
  };

  const seedComment = ({ number, authorLogin = login, body, createdAt }) =>
    exportComment(insertComment({ number, actorLogin: authorLogin, body, createdAt }));

  const seedLabel = ({ number, labelName, actorLogin = login, at }) =>
    applyLabel({ number, labelName, actorLogin, at });

  const seedReopened = ({ number, actorLogin = login, at }) => {
    getStoredIssue(number).state = OPEN_STATE;
    recordEvent({ number, event: 'reopened', actorLogin, at });
  };

  const seedReviewThread = ({
    number,
    path = 'apps/money-tracker/src/app/page.tsx',
    line = FIRST_POSITION,
    isResolved = false,
    isOutdated = false,
    commentList = [{}],
  }) => {
    const threadList = store.reviewThreadMap.get(number) ?? [];
    const threadNumber = threadList.length + FIRST_POSITION;
    const id = `PRRT_${number}_${threadNumber}`;
    const thread = {
      id,
      isResolved,
      isOutdated,
      path,
      line,
      commentList: commentList.map(
        ({ login: authorLogin = login, body = 'please change this', createdAt }, index) => ({
          login: authorLogin,
          body,
          url: `https://github.com/${repo}/pull/${number}#discussion_r${threadNumber}${index}`,
          createdAt: createdAt ?? now().toISOString(),
        }),
      ),
    };

    threadList.push(thread);
    store.reviewThreadMap.set(number, threadList);

    return structuredClone(thread);
  };

  const seedReview = ({
    number,
    authorLogin = login,
    body = '',
    state = 'COMMENTED',
    submittedAt = now().toISOString(),
  }) => {
    const review = {
      id: store.nextCommentId,
      user: { login: authorLogin },
      body,
      state,
      // GitHub sends no `submitted_at` for a review that is not submitted yet.
      ...(state === 'PENDING' ? {} : { submitted_at: submittedAt }),
    };

    store.nextCommentId += COUNT_STEP;
    store.reviewMap.set(number, [...(store.reviewMap.get(number) ?? []), review]);

    return structuredClone(review);
  };

  return {
    seedIssue,
    setHead,
    seedPull,
    seedComment,
    seedLabel,
    seedReopened,
    seedReviewThread,
    seedReview,
  };
};

export const createFakeGh = ({
  now = () => new Date(),
  login = 'owner-human',
  latency = async () => {},
  readLagMs = NO_READ_LAG_MS,
  repo = DEFAULT_REPO,
} = {}) => {
  const store = createStore();
  const operations = createStoreOperations({ store, now });
  const seeder = createSeeder({ store, operations, now, login, repo });
  const { seedIssue } = seeder;
  const createClientOf = (actorLogin, { dryRun = false } = {}) =>
    createClient({ store, operations, seedIssue, latency, readLagMs, actorLogin, dryRun });

  return {
    ...createClientOf(login),
    ...seeder,
    store,
    closePull: (number, { merged = true } = {}) => operations.closeStoredPull(number, { merged }),
    as: (actorLogin) => createClientOf(actorLogin),
    asDryRun: () => createClientOf(login, { dryRun: true }),
    listStoredComments: (number) =>
      store.commentList.filter((comment) => comment.issueNumber === number).map(exportComment),
    getLabelNameList: (number) =>
      operations.getStoredIssue(number).labels.map((label) => label.name),
  };
};

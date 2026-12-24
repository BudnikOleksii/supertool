import { performance } from 'node:perf_hooks';

import { DRY_RUN_COMMENT_ID, GhError } from '../gh.mjs';

const FIRST_COMMENT_ID = 1000;
const DEFAULT_REPO = 'owner-human/supertool';
const DEFAULT_BASE_BRANCH = 'main';
export const MERGE_BASE_SHA = 'b'.repeat(40);
const OPEN_STATE = 'open';
const CLOSED_STATE = 'closed';

const createNotFoundError = (description) =>
  new GhError({ argList: ['api', description], exitCode: 1, stderr: 'gh: Not Found (HTTP 404)' });

const checkIsSameName = (left, right) => left.toLowerCase() === right.toLowerCase();

export const createFakeGh = ({
  now = () => new Date(),
  login = 'owner-human',
  latency = async () => {},
  readLagMs = 0,
  repo = DEFAULT_REPO,
} = {}) => {
  const store = {
    issueMap: new Map(),
    pullMap: new Map(),
    commentList: [],
    eventMap: new Map(),
    repoLabelList: [],
    checkRunMap: new Map(),
    statusMap: new Map(),
    reviewThreadMap: new Map(),
    reviewMap: new Map(),
    requiredCheckList: [],
    branchList: [],
    fileTextMap: new Map(),
    writeList: [],
    nextCommentId: FIRST_COMMENT_ID,
    nextNumber: 1,
  };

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

    store.nextCommentId += 1;
    store.commentList.push(comment);

    return comment;
  };

  const exportComment = ({
    committedAtMs: _committedAtMs,
    issueNumber: _issueNumber,
    ...comment
  }) => structuredClone(comment);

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

  const createClient = (actorLogin, { dryRun = false } = {}) => {
    const plannedCallList = [];

    const write = async (name, argList, apply, dryRunResult = null) => {
      if (dryRun) {
        plannedCallList.push({ call: name, argList });

        return dryRunResult;
      }

      await latency();

      const result = apply();

      store.writeList.push({ call: name, argList, actor: actorLogin });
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
                issue.state === state &&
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
          'createComment',
          [number, body],
          () => {
            getStoredIssue(number);

            return exportComment(insertComment({ number, actorLogin, body }));
          },
          { id: DRY_RUN_COMMENT_ID, body, dryRun: true },
        ),

      updateComment: (commentId, body) =>
        write(
          'updateComment',
          [commentId, body],
          () => {
            const comment = findComment(commentId);

            comment.body = body;

            return exportComment(comment);
          },
          { id: commentId, body, dryRun: true },
        ),

      deleteComment: (commentId) =>
        write('deleteComment', [commentId], () => {
          store.commentList.splice(store.commentList.indexOf(findComment(commentId)), 1);

          return null;
        }),

      addLabels: (number, labelList) =>
        write('addLabels', [number, labelList], () => {
          for (const labelName of labelList) {
            applyLabel({ number, labelName, actorLogin });
          }

          return structuredClone(getStoredIssue(number).labels);
        }),

      removeLabel: (number, labelName) =>
        write('removeLabel', [number, labelName], () => {
          const issue = getStoredIssue(number);
          const index = issue.labels.findIndex((label) => checkIsSameName(label.name, labelName));

          if (index === -1) {
            throw createNotFoundError(`issues/${number}/labels/${labelName}`);
          }

          issue.labels.splice(index, 1);
          recordEvent({ number, event: 'unlabeled', labelName, actorLogin });

          return structuredClone(issue.labels);
        }),

      listEvents: (number) => read(() => store.eventMap.get(number) ?? []),

      listLabels: () => read(() => store.repoLabelList),

      createLabel: (label) =>
        write('createLabel', [label], () => {
          store.repoLabelList.push({ ...label });

          return label;
        }),

      updateLabel: (currentName, label) =>
        write('updateLabel', [currentName, label], () => {
          const index = store.repoLabelList.findIndex((candidate) =>
            checkIsSameName(candidate.name, currentName),
          );

          if (index === -1) {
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

          const { number: _number, pull_request: _pullRequest, ...issue } = getStoredIssue(number);

          return {
            number,
            ...issue,
            ...pull,
            fileList: undefined,
            pushedAtBySha: undefined,
            closesList: undefined,
            mergedAt: undefined,
            mergeableList: undefined,
            mergeable:
              pull.mergeableList.length > 1 ? pull.mergeableList.shift() : pull.mergeableList[0],
          };
        }),

      listOpenPulls: () =>
        read(() =>
          [...store.pullMap.entries()]
            .filter(([number]) => getStoredIssue(number).state === OPEN_STATE)
            .map(([number, pull]) => ({
              number,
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
        write('mergePull', [number, headSha], () => {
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

      closeIssue: (number) =>
        write('closeIssue', [number], () => {
          getStoredIssue(number).state = 'closed';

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

      // afk:pr-body (T-77)
      updatePullBody: (number, body) =>
        write(
          'updatePullBody',
          [number, body],
          () => {
            if (!store.pullMap.has(number)) {
              throw createNotFoundError(`pulls/${number}`);
            }

            getStoredIssue(number).body = body;

            return { number, body };
          },
          { number, body, dryRun: true },
        ),
    };
  };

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
      ...(isPull ? { pull_request: {} } : {}),
    });
    store.nextNumber = Math.max(store.nextNumber, number) + 1;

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
    headSha = 'a'.repeat(40),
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

  const seedReviewThread = ({
    number,
    path = 'apps/money-tracker/src/app/page.tsx',
    line = 1,
    isResolved = false,
    isOutdated = false,
    commentList = [{}],
  }) => {
    const threadList = store.reviewThreadMap.get(number) ?? [];
    const id = `PRRT_${number}_${threadList.length + 1}`;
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
          url: `https://github.com/${repo}/pull/${number}#discussion_r${threadList.length + 1}${index}`,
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

    store.nextCommentId += 1;
    store.reviewMap.set(number, [...(store.reviewMap.get(number) ?? []), review]);

    return structuredClone(review);
  };

  const listStoredComments = (number) =>
    store.commentList.filter((comment) => comment.issueNumber === number).map(exportComment);

  const getLabelNameList = (number) => getStoredIssue(number).labels.map((label) => label.name);

  return {
    ...createClient(login),
    store,
    closePull: (number, { merged = true } = {}) => closeStoredPull(number, { merged }),
    as: (actorLogin) => createClient(actorLogin),
    asDryRun: () => createClient(login, { dryRun: true }),
    seedIssue,
    seedPull,
    setHead,
    seedComment,
    seedLabel,
    seedReviewThread,
    seedReview,
    listStoredComments,
    getLabelNameList,
  };
};

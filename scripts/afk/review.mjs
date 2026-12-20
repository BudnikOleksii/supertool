import { createRefusal, createUsageError } from './cli.mjs';
import { checkIsForkHead, PULL_TYPE, REVIEWER_ROLE_BY_TYPE } from './gates.mjs';
import { checkHasLabelKey } from './labels.mjs';
import { checkIsTrustedLogin, findLatestMarkerComment, formatMarker } from './markers.mjs';

export const REVIEW_KIND = 'review';

export const VERDICT = {
  PASS: 'pass',
  CHANGES: 'changes',
};

export const REVIEW_STATE = {
  NO_VERDICT: 'no-verdict',
  STALE_VERDICT: 'verdict-for-another-sha',
  REVIEWED: 'reviewed',
};

export const REVIEW_REFUSAL = {
  NOT_A_REVIEWER: 'not-a-reviewer-role',
  NOT_OPEN: 'not-open',
  DRAFT: 'draft',
  UNTRUSTED_AUTHOR: 'untrusted-author',
  FORK_HEAD: 'fork-head',
  WRONG_REVIEWER_ROLE: 'wrong-reviewer-role',
  HEAD_MOVED: 'head-moved',
  ALREADY_REVIEWED: 'head-sha-already-reviewed',
  IMMUTABLE: 'verdict-is-immutable',
};

export const MAX_REVIEW_BODY_LENGTH = 60_000;

const OPEN_STATE = 'open';
const SHA_PATTERN = /^[0-9a-f]{40}$/;
const COUNT_PATTERN = /^(?:0|[1-9][0-9]*)$/;

const getPullType = (pull, config) =>
  checkHasLabelKey(pull, config, 'prd') ? PULL_TYPE.PRD : PULL_TYPE.CODE;

const findPullRefusal = ({ pull, config, role, expectedRole }) => {
  if (pull.state !== OPEN_STATE) {
    return REVIEW_REFUSAL.NOT_OPEN;
  }

  if (pull.draft === true) {
    return REVIEW_REFUSAL.DRAFT;
  }

  if (!checkIsTrustedLogin(pull.user?.login, config.humans)) {
    return REVIEW_REFUSAL.UNTRUSTED_AUTHOR;
  }

  if (checkIsForkHead(pull)) {
    return REVIEW_REFUSAL.FORK_HEAD;
  }

  return role === expectedRole ? null : REVIEW_REFUSAL.WRONG_REVIEWER_ROLE;
};

export const findLatestReview = ({ commentList, config, role }) =>
  findLatestMarkerComment(
    commentList,
    config.humans,
    (marker) => marker.kind === REVIEW_KIND && marker.role === role,
  );

export const summarizeReview = (latest) => {
  if (latest === null) {
    return null;
  }

  return {
    commentId: latest.comment.id,
    agent: latest.marker.agent,
    sha: latest.marker.sha ?? null,
    verdict: latest.marker.verdict ?? null,
    mustfix: latest.marker.mustfix ?? null,
  };
};

const getState = (latest, headSha) => {
  if (latest === null) {
    return REVIEW_STATE.NO_VERDICT;
  }

  return latest.marker.sha === headSha ? REVIEW_STATE.REVIEWED : REVIEW_STATE.STALE_VERDICT;
};

export const getReviewState = async ({ gh, config }, { number, role }) => {
  const pull = await gh.getPull(number);
  const type = getPullType(pull, config);
  const expectedRole = REVIEWER_ROLE_BY_TYPE[type];
  const headSha = pull.head.sha;
  const latest = findLatestReview({ commentList: await gh.listComments(number), config, role });
  const state = getState(latest, headSha);
  const refusal =
    findPullRefusal({ pull, config, role, expectedRole }) ??
    (state === REVIEW_STATE.REVIEWED ? REVIEW_REFUSAL.ALREADY_REVIEWED : null);

  return {
    pr: number,
    type,
    role,
    expectedRole,
    headSha,
    state,
    reviewable: refusal === null,
    refusal,
    previousReview: summarizeReview(latest),
  };
};

export const checkIsReviewMarker = (marker) => marker.kind === REVIEW_KIND;

export const assertReviewMarker = (marker) => {
  if (!Object.values(REVIEWER_ROLE_BY_TYPE).includes(marker.role)) {
    throw createRefusal(
      REVIEW_REFUSAL.NOT_A_REVIEWER,
      `only ${Object.values(REVIEWER_ROLE_BY_TYPE).join(' and ')} post kind=review, got role "${marker.role}"`,
    );
  }

  if (!SHA_PATTERN.test(marker.sha ?? '')) {
    throw createUsageError(
      `kind=review needs --set sha=<full 40-character head SHA>, got "${marker.sha}"`,
    );
  }

  if (!Object.values(VERDICT).includes(marker.verdict)) {
    throw createUsageError(`kind=review needs --set verdict=pass|changes, got "${marker.verdict}"`);
  }

  if (!COUNT_PATTERN.test(String(marker.mustfix ?? ''))) {
    throw createUsageError(
      `kind=review needs --set mustfix=<non-negative integer>, got "${marker.mustfix}"`,
    );
  }

  const mustFixCount = Number(marker.mustfix);

  if ((marker.verdict === VERDICT.PASS) !== (mustFixCount === 0)) {
    throw createUsageError(
      `verdict=${marker.verdict} contradicts mustfix=${mustFixCount}: pass means no must-fix finding, changes means at least one`,
    );
  }

  return mustFixCount;
};

const assertReviewBody = (body) => {
  if (body.trim() === '') {
    throw createUsageError('the review body is empty');
  }

  if (body.length > MAX_REVIEW_BODY_LENGTH) {
    throw createUsageError(
      `the review body has ${body.length} characters; the limit is ${MAX_REVIEW_BODY_LENGTH}`,
    );
  }
};

export const assertReviewAllowed = async (ctx, { number, marker, body }) => {
  const mustFixCount = assertReviewMarker(marker);

  assertReviewBody(body);

  const reviewState = await getReviewState(ctx, { number, role: marker.role });
  const refusal =
    reviewState.refusal ?? (reviewState.headSha === marker.sha ? null : REVIEW_REFUSAL.HEAD_MOVED);

  if (refusal !== null) {
    throw createRefusal(refusal, `pull request ${number} cannot take this verdict: ${refusal}`, {
      pr: number,
      headSha: reviewState.headSha,
      reviewedSha: marker.sha,
      previousReview: reviewState.previousReview,
    });
  }

  return {
    pr: number,
    headSha: marker.sha,
    verdict: marker.verdict,
    mustfix: mustFixCount,
    marker: formatMarker(marker),
    previousReview: reviewState.previousReview,
  };
};

export const createImmutableVerdictRefusal = () =>
  createRefusal(
    REVIEW_REFUSAL.IMMUTABLE,
    'a kind=review comment is never edited into place: a verdict belongs to one head SHA, and a new push gets a new review comment',
  );

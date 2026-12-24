import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { createRefusal, createUsageError } from './cli.mjs';
import { NO_MUST_FIX } from './constants.mjs';
import {
  checkIsForkHead,
  convertGlobToRegExp,
  PULL_TYPE,
  REVIEWER_ROLE_BY_TYPE,
  VERDICT_REASON,
} from './gates.mjs';
import { checkHasLabelKey } from './labels.mjs';
import { checkIsTrustedLogin, findLatestMarkerComment, formatMarker } from './markers.mjs';
import {
  assertHasCriteria,
  checkIsCurrentVerdict,
  readPullRequirements,
  REQUIREMENT_REASON,
} from './requirements.mjs';
import {
  assertStoryBody,
  evaluateStoryReview,
  renderStoryReview,
  WAIT_HUMAN,
} from './story-review.mjs';

export const REVIEW_KIND = 'review';

export const VERDICT = {
  PASS: 'pass',
  CHANGES: 'changes',
};

export const REVIEW_STATE = {
  NO_VERDICT: VERDICT_REASON.NO_VERDICT,
  STALE_VERDICT: VERDICT_REASON.OTHER_SHA,
  STALE_REQUIREMENTS: VERDICT_REASON.OTHER_REQUIREMENTS,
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
  REQUIREMENTS_CHANGED: REQUIREMENT_REASON.CHANGED,
};

export const MAX_REVIEW_BODY_LENGTH = 60_000;

const OPEN_STATE = 'open';
const SHA_PATTERN = /^[0-9a-f]{40}$/;
const COMPUTED_KEY_LIST = ['verdict', 'mustfix', 'req', 'story', 'wait'];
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
    ...(latest.marker.req === undefined ? {} : { requirementVersion: latest.marker.req }),
  };
};

const getState = ({ latest, headSha, requirements }) => {
  if (latest === null) {
    return REVIEW_STATE.NO_VERDICT;
  }

  if (checkIsCurrentVerdict({ marker: latest.marker, headSha, requirements })) {
    return REVIEW_STATE.REVIEWED;
  }

  return latest.marker.sha === headSha
    ? REVIEW_STATE.STALE_REQUIREMENTS
    : REVIEW_STATE.STALE_VERDICT;
};

export const getReviewState = async (ctx, { number, role }) => {
  const { gh, config } = ctx;
  const pull = await gh.getPull(number);
  const type = getPullType(pull, config);
  const expectedRole = REVIEWER_ROLE_BY_TYPE[type];
  const headSha = pull.head.sha;
  const latest = findLatestReview({ commentList: await gh.listComments(number), config, role });
  const requirements = type === PULL_TYPE.CODE ? await readPullRequirements(ctx, { pull }) : null;
  const state = getState({ latest, headSha, requirements });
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
    requirements,
    previousReview: summarizeReview(latest),
  };
};

export const checkIsReviewMarker = (marker) => marker.kind === REVIEW_KIND;

const assertReviewTarget = (marker) => {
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
};

export const assertReviewMarker = (marker) => {
  assertReviewTarget(marker);

  if (!Object.values(VERDICT).includes(marker.verdict)) {
    throw createUsageError(`kind=review needs --set verdict=pass|changes, got "${marker.verdict}"`);
  }

  if (!COUNT_PATTERN.test(String(marker.mustfix ?? ''))) {
    throw createUsageError(
      `kind=review needs --set mustfix=<non-negative integer>, got "${marker.mustfix}"`,
    );
  }

  const mustFixCount = Number(marker.mustfix);

  if ((marker.verdict === VERDICT.PASS) !== (mustFixCount === NO_MUST_FIX)) {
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

const assertNoRefusal = (reviewState, { number, marker }) => {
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
};

const assertNoComputedKey = (marker) => {
  const keyList = COMPUTED_KEY_LIST.filter((key) => marker[key] !== undefined);

  if (keyList.length > EMPTY_LENGTH) {
    throw createUsageError(
      `with --review-file the script computes ${keyList.join(', ')}; do not pass it with --set`,
    );
  }
};

/*
 * The verdict of a story: the item statuses and the must-fix findings come from the review file,
 * the count, the verdict and the comment are computed.
 */
export const buildStoryReview = (ctx, { requirements, sha, body, review }) => {
  assertHasCriteria(requirements);
  assertStoryBody(body);

  if (review?.requirementVersion !== requirements.version) {
    throw createRefusal(
      REVIEW_REFUSAL.REQUIREMENTS_CHANGED,
      `story #${requirements.story} is at requirements version ${requirements.version}, the review read "${review?.requirementVersion}"`,
      { story: requirements.story, requirementVersion: requirements.version },
    );
  }

  const evaluation = evaluateStoryReview({
    review,
    requirements,
    sha,
    readFile: ctx.git.readFile,
    storyTestPathPattern: convertGlobToRegExp(ctx.config.project.storyTestPattern),
  });

  return {
    evaluation,
    body: renderStoryReview({ body, requirements, evaluation }),
    markerFieldMap: {
      verdict: evaluation.isPass ? VERDICT.PASS : VERDICT.CHANGES,
      mustfix: evaluation.mustFixCount,
      story: requirements.story,
      req: requirements.version,
      ...(evaluation.waitsOnHuman ? { wait: WAIT_HUMAN } : {}),
    },
  };
};

const assertMarkerFitsReview = ({ marker, isStoryReview }) => {
  if (isStoryReview) {
    assertReviewTarget(marker);
    assertNoComputedKey(marker);
  } else {
    assertReviewMarker(marker);
  }
};

const assertReviewFitsPull = ({ number, requirements, isStoryReview }) => {
  if (isStoryReview !== (requirements !== null)) {
    throw createUsageError(
      isStoryReview
        ? `pull request ${number} is not the pull request of a story; post its verdict with --set verdict and --set mustfix`
        : `pull request ${number} implements story #${requirements.story}; its verdict needs --review-file <json>`,
    );
  }
};

const buildReviewComment = ({ number, marker, body, previousReview }) => {
  const mustFixCount = assertReviewMarker(marker);

  assertReviewBody(body);

  return {
    marker,
    body,
    report: {
      pr: number,
      headSha: marker.sha,
      verdict: marker.verdict,
      mustfix: mustFixCount,
      marker: formatMarker(marker),
      previousReview,
    },
  };
};

export const prepareReview = async (ctx, { number, marker, body, review }) => {
  const isStoryReview = review !== undefined;

  assertMarkerFitsReview({ marker, isStoryReview });
  assertReviewBody(body);

  const reviewState = await getReviewState(ctx, { number, role: marker.role });
  const { requirements, previousReview } = reviewState;

  assertNoRefusal(reviewState, { number, marker });
  assertReviewFitsPull({ number, requirements, isStoryReview });

  const story = isStoryReview
    ? buildStoryReview(ctx, { requirements, sha: marker.sha, body, review })
    : null;

  return buildReviewComment({
    number,
    marker: { ...marker, ...story?.markerFieldMap },
    body: story?.body ?? body,
    previousReview,
  });
};

export const createImmutableVerdictRefusal = () =>
  createRefusal(
    REVIEW_REFUSAL.IMMUTABLE,
    'a kind=review comment is never edited into place: a verdict belongs to one head SHA, and a new push gets a new review comment',
  );

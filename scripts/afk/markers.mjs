import { createUsageError } from './cli.mjs';

const SAME_TIME_DIFFERENCE = 0;

export const MARKER_KIND_LIST = [
  'claim',
  'takeover',
  'status',
  'proposal',
  'review',
  'grill',
  'report',
  'body',
  'deviation',
  'papercut',
  'bug',
  'idea',
  'concept-review',
];

export const COMMENT_ORIGIN = {
  HUMAN: 'human',
  AGENT: 'agent',
  OUTSIDER: 'outsider',
};

/*
 * The interactive session that works for the owner is not a role: it holds no claim and gives no
 * verdict, so its marker only says who wrote the comment (T-123).
 */
export const ORCHESTRATOR = {
  role: 'orchestrator',
  agent: 'orchestrator-1',
  kind: 'report',
};

const MARKER_PREFIX = '<!-- afk:';
const MARKER_LINE_PATTERN = /^<!-- afk:(?<entries>[^\n]*?) -->(?:\r?\n|$)/;
const MARKER_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;
const MARKER_VALUE_PATTERN = /^[A-Za-z0-9._:+@#/-]+$/;
const AGENT_ID_PATTERN = /^(?<role>.+)-(?<instance>[1-9][0-9]*)$/;
const REQUIRED_KEY_LIST = ['role', 'agent', 'kind'];

export const parseAgentId = (agent) => {
  const match = AGENT_ID_PATTERN.exec(agent ?? '');

  if (match === null) {
    return null;
  }

  const { role, instance } = match.groups;

  return { role, instance: Number(instance) };
};

export const assertAgentId = (agent, config) => {
  const parsed = parseAgentId(agent);

  if (parsed === null) {
    throw createUsageError(`agent id must look like <role>-<instance>, got "${agent}"`);
  }

  const role = config.roles[parsed.role];

  if (role === undefined) {
    throw createUsageError(`"${parsed.role}" is not a role key in afk.config.json`);
  }

  if (parsed.instance > role.instances) {
    throw createUsageError(
      `"${agent}" exceeds the ${role.instances} configured instance(s) of ${parsed.role}`,
    );
  }

  return parsed;
};

const assertMarkerFields = (marker) => {
  for (const requiredKey of REQUIRED_KEY_LIST) {
    if (marker[requiredKey] === undefined) {
      throw createUsageError(`marker is missing "${requiredKey}"`);
    }
  }

  if (!MARKER_KIND_LIST.includes(marker.kind)) {
    throw createUsageError(`marker kind must be one of ${MARKER_KIND_LIST.join(', ')}`);
  }
};

export const formatMarker = (marker) => {
  assertMarkerFields(marker);

  const extraEntryList = Object.entries(marker).filter(
    ([key, value]) => !REQUIRED_KEY_LIST.includes(key) && value !== undefined,
  );
  const entryList = [...REQUIRED_KEY_LIST.map((key) => [key, marker[key]]), ...extraEntryList];

  for (const [key, value] of entryList) {
    if (!MARKER_KEY_PATTERN.test(key) || !MARKER_VALUE_PATTERN.test(String(value))) {
      throw createUsageError(`marker entry "${key}=${value}" has characters that are not allowed`);
    }
  }

  return `<!-- afk:${entryList.map(([key, value]) => `${key}=${value}`).join(' ')} -->`;
};

/*
 * `null` means unmarked, and only that: the comment may be the human's. A line that starts like a
 * marker and cannot be read (a typo, a kind this checkout does not know yet) was not typed by the
 * human either, so it gives a marker without keys, which matches no role and no kind.
 */
export const parseMarker = (body) => {
  if (!(body ?? '').startsWith(MARKER_PREFIX)) {
    return null;
  }

  const match = MARKER_LINE_PATTERN.exec(body);

  if (match === null) {
    return {};
  }

  const entryList = match.groups.entries
    .split(/\s+/)
    .map((token) => token.split('='))
    .filter(
      ([key, ...valuePartList]) =>
        MARKER_KEY_PATTERN.test(key ?? '') && valuePartList.join('=') !== '',
    )
    .map(([key, ...valuePartList]) => [key, valuePartList.join('=')]);
  const marker = Object.fromEntries(entryList);

  if (
    REQUIRED_KEY_LIST.some((key) => !Object.hasOwn(marker, key)) ||
    !MARKER_KIND_LIST.includes(marker.kind)
  ) {
    return {};
  }

  return marker;
};

export const stripMarker = (body) => (body ?? '').replace(MARKER_LINE_PATTERN, '');

export const checkIsTrustedLogin = (login, humanList) =>
  typeof login === 'string' &&
  humanList.some((human) => human.toLowerCase() === login.toLowerCase());

export const classifyComment = (comment, humanList) => {
  if (!checkIsTrustedLogin(comment.user?.login, humanList)) {
    return { origin: COMMENT_ORIGIN.OUTSIDER, marker: null };
  }

  const marker = parseMarker(comment.body);

  if (marker === null) {
    return { origin: COMMENT_ORIGIN.HUMAN, marker: null };
  }

  return { origin: COMMENT_ORIGIN.AGENT, marker };
};

export const compareCommentOrder = (left, right) => {
  const timeDifference = Date.parse(left.created_at) - Date.parse(right.created_at);

  return timeDifference === SAME_TIME_DIFFERENCE ? left.id - right.id : timeDifference;
};

export const listAgentCommentList = (commentList, humanList) =>
  commentList
    .map((comment) => ({ comment, ...classifyComment(comment, humanList) }))
    .filter(({ origin }) => origin === COMMENT_ORIGIN.AGENT)
    .toSorted((left, right) => compareCommentOrder(left.comment, right.comment));

export const listHumanCommentList = (commentList, humanList) =>
  commentList
    .filter((comment) => classifyComment(comment, humanList).origin === COMMENT_ORIGIN.HUMAN)
    .toSorted(compareCommentOrder);

export const findLatestMarkerComment = (commentList, humanList, checkMatches) =>
  listAgentCommentList(commentList, humanList).findLast(({ marker }) => checkMatches(marker)) ??
  null;

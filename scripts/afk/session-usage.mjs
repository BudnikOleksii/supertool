import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { FIRST_INDEX } from './constants.mjs';

/*
 * Reads the local transcript of one Claude Code session into numbers and names (T-159). The format
 * is not documented, so every reader accepts a missing field. No text of a prompt, an answer or a
 * command leaves this module: a command becomes a name from PROGRAM_NAME_SET.
 */

const TRANSCRIPT_EXTENSION = '.jsonl';
const META_EXTENSION = '.meta.json';
const SUBAGENT_DIR_NAME = 'subagents';
const MISSING_CODE_SET = new Set(['ENOENT', 'ENOTDIR']);
const COST_ROW_TYPE = 'cost-state';
const ASSISTANT_ROW_TYPE = 'assistant';
const REJECT_DECISION = 'reject';
const SYNTHETIC_MODEL = '<synthetic>';
const SHELL_TOOL = 'Bash';
const NO_TOKENS = 0;
const WHOLE_SHARE = 1;
const ROW_HINT_LIST = [
  `"${COST_ROW_TYPE}"`,
  `"type":"${ASSISTANT_ROW_TYPE}"`,
  `"decision":"${REJECT_DECISION}"`,
];
const ASSIGNMENT_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*=/;
const COMMAND_SEPARATOR_PATTERN = /&&|\|\||[;|\n]/;
// The brackets are for a model with a variant, such as a longer context.
const NAME_PATTERN = /^[A-Za-z][\w:.[\]-]{0,79}$/;

export const UNKNOWN_NAME = 'unknown';
export const OTHER_PROGRAM = 'other';

/*
 * The price of a token against the price of an input token. With these weights the 585 sessions of
 * the two current models (December 2026) give one and the same price per model.
 */
const TOKEN_WEIGHT_MAP = {
  inputTokens: 1,
  outputTokens: 5,
  cacheReadTokens: 0.05,
  cacheWriteShortTokens: 1.25,
  cacheWriteLongTokens: 2,
};

// `cd` is not here: the program after it is the one that was denied.
const PROGRAM_NAME_SET = new Set(
  `awk bash cat chmod cp curl docker echo eval export find for gh git grep
    head kill ln ls lsof mkdir mv node npm npx pkill pnpm printf ps psql
    python3 rg rm rmdir screen sed set sh sleep sort source tail tee touch tr
    wc wget while xargs zsh`.split(/\s+/),
);

const readOptional = (read) => {
  try {
    return read();
  } catch (error) {
    if (MISSING_CODE_SET.has(error.code)) {
      return null;
    }

    throw error;
  }
};

const parseRow = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
};

const checkHasTime = (row) => Number.isFinite(Date.parse(row?.timestamp ?? ''));

// Only the lines that matter are parsed: the transcripts take hundreds of megabytes.
const readTranscript = (filePath) => {
  const text = readOptional(() => readFileSync(filePath, 'utf8'));

  if (text === null) {
    return null;
  }

  const lineList = text.split('\n');
  const rowList = lineList
    .filter((line) => ROW_HINT_LIST.some((hint) => line.includes(hint)))
    .map(parseRow)
    .filter((row) => row !== null && typeof row === 'object');
  const firstLine = lineList.find((line) => checkHasTime(parseRow(line)));
  const lastLine = lineList.findLast((line) => checkHasTime(parseRow(line)));

  return {
    rowList,
    startedAt: parseRow(firstLine ?? '')?.timestamp ?? null,
    endedAt: parseRow(lastLine ?? '')?.timestamp ?? null,
  };
};

const toCount = (value) => (Number.isFinite(value) ? value : NO_TOKENS);
const toCost = (value) => (Number.isFinite(value) ? value : null);
const toName = (value) =>
  typeof value === 'string' && NAME_PATTERN.test(value) ? value : UNKNOWN_NAME;

export const toModelUsageList = (modelUsage) =>
  Object.entries(modelUsage ?? {}).map(([model, usage]) => ({
    model: toName(model),
    inputTokens: toCount(usage?.inputTokens),
    outputTokens: toCount(usage?.outputTokens),
    cacheReadTokens: toCount(usage?.cacheReadInputTokens),
    // The result of `claude -p` has no split of the cache writes, so all of them count as short.
    cacheWriteShortTokens:
      toCount(usage?.cacheCreationInputTokens) -
      toCount(usage?.cacheCreationEphemeral1hInputTokens),
    cacheWriteLongTokens: toCount(usage?.cacheCreationEphemeral1hInputTokens),
    costUsd: toCost(usage?.costUSD),
  }));

const toMessageTokenMap = (usage) => {
  const longTokens = toCount(usage?.cache_creation?.ephemeral_1h_input_tokens);

  return {
    inputTokens: toCount(usage?.input_tokens),
    outputTokens: toCount(usage?.output_tokens),
    cacheReadTokens: toCount(usage?.cache_read_input_tokens),
    cacheWriteShortTokens: toCount(usage?.cache_creation_input_tokens) - longTokens,
    cacheWriteLongTokens: longTokens,
  };
};

const sumTokenMap = (tokenMapList) =>
  Object.fromEntries(
    Object.keys(TOKEN_WEIGHT_MAP).map((name) => [
      name,
      tokenMapList.reduce((total, tokenMap) => total + tokenMap[name], NO_TOKENS),
    ]),
  );

const weighTokens = (tokenMap) =>
  Object.entries(TOKEN_WEIGHT_MAP).reduce(
    (total, [name, weight]) => total + tokenMap[name] * weight,
    NO_TOKENS,
  );

const estimateCost = ({ model, tokenMap, modelList }) => {
  const usage = modelList.find((item) => item.model === model);
  const totalWeight = usage === undefined ? NO_TOKENS : weighTokens(usage);

  return totalWeight === NO_TOKENS || usage.costUsd === null
    ? null
    : usage.costUsd * Math.min(WHOLE_SHARE, weighTokens(tokenMap) / totalWeight);
};

const checkIsAnswer = (row) =>
  row.type === ASSISTANT_ROW_TYPE &&
  row.message?.usage !== undefined &&
  row.message.model !== SYNTHETIC_MODEL;

// A message has one row per content block, and the last row has its final usage.
const listAnswerList = (rowList) => [
  ...new Map(rowList.filter(checkIsAnswer).map((row) => [row.message.id, row])).values(),
];

const measureDuration = ({ startedAt, endedAt }) =>
  startedAt === null ? null : Date.parse(endedAt) - Date.parse(startedAt);

const toSubagentList = ({ type, transcript }, modelList) => {
  const answerMap = Map.groupBy(listAnswerList(transcript.rowList), (row) =>
    toName(row.message.model),
  );
  const durationMs = measureDuration(transcript);

  // A subagent that ran and cannot be read stays in the list, with an unknown cost.
  if (answerMap.size === NO_TOKENS) {
    return [{ ...sumTokenMap([]), type, model: UNKNOWN_NAME, durationMs, costUsd: null }];
  }

  return [...answerMap].map(([model, answerList]) => {
    const tokenMap = sumTokenMap(answerList.map((row) => toMessageTokenMap(row.message.usage)));
    const costUsd = estimateCost({ model, tokenMap, modelList });

    return Object.assign(tokenMap, { type, model, durationMs, costUsd });
  });
};

const getProgramName = (command) =>
  String(command ?? '')
    .split(COMMAND_SEPARATOR_PATTERN)
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .find((word) => !ASSIGNMENT_PATTERN.test(word)),
    )
    .map((word) => basename(word ?? ''))
    .find((name) => PROGRAM_NAME_SET.has(name)) ?? OTHER_PROGRAM;

const toDenial = ({ name, input }) => ({
  tool: toName(name),
  program: name === SHELL_TOOL ? getProgramName(input?.command) : null,
});

export const countDenials = (toolUseList) =>
  [
    ...Map.groupBy(toolUseList.map(toDenial), ({ tool, program }) => `${tool} ${program}`).values(),
  ].map((denialList) => Object.assign(denialList[FIRST_INDEX], { count: denialList.length }));

const toBlockList = (row) => (Array.isArray(row.message?.content) ? row.message.content : []);

const listDeniedToolUses = (rowList) => {
  const toolUseMap = new Map(
    rowList
      .filter((row) => row.type === ASSISTANT_ROW_TYPE)
      .flatMap(toBlockList)
      .filter((block) => block.type === 'tool_use')
      .map((block) => [block.id, block]),
  );

  return rowList
    .filter((row) => row.permissionDecision?.decision === REJECT_DECISION)
    .flatMap(toBlockList)
    .filter((block) => block.type === 'tool_result')
    .map((block) => toolUseMap.get(block.tool_use_id) ?? {});
};

const readSubagentType = (dirPath, fileName) => {
  const metaName = `${fileName.slice(FIRST_INDEX, -TRANSCRIPT_EXTENSION.length)}${META_EXTENSION}`;
  const text = readOptional(() => readFileSync(join(dirPath, metaName), 'utf8'));

  return toName(parseRow(text ?? '')?.agentType);
};

const readSubagentFileList = (sessionDir) => {
  const dirPath = join(sessionDir, SUBAGENT_DIR_NAME);

  return (readOptional(() => readdirSync(dirPath)) ?? [])
    .filter((fileName) => fileName.endsWith(TRANSCRIPT_EXTENSION))
    .toSorted()
    .map((fileName) => ({
      type: readSubagentType(dirPath, fileName),
      transcript: readTranscript(join(dirPath, fileName)),
    }));
};

export const listSessionIdList = (projectDir) =>
  (readOptional(() => readdirSync(projectDir)) ?? [])
    .filter((fileName) => fileName.endsWith(TRANSCRIPT_EXTENSION))
    .map((fileName) => fileName.slice(FIRST_INDEX, -TRANSCRIPT_EXTENSION.length))
    .toSorted();

export const getTranscriptPath = (projectDir, sessionId) =>
  join(projectDir, `${sessionId}${TRANSCRIPT_EXTENSION}`);

// The answer is null when there is no transcript.
export const readSessionUsage = ({ projectDir, sessionId, modelUsage }) => {
  const transcript = readTranscript(getTranscriptPath(projectDir, sessionId));

  if (transcript === null) {
    return null;
  }

  const { rowList, startedAt } = transcript;
  const costRow = rowList.findLast((row) => row.type === COST_ROW_TYPE);
  const modelList = toModelUsageList(costRow?.modelUsage ?? modelUsage);
  const fileList = readSubagentFileList(join(projectDir, sessionId));
  const turnCount = listAnswerList(rowList).length;

  return {
    // False for a transcript of another shape: its empty lists then say nothing.
    isRecognised: costRow?.modelUsage !== undefined || turnCount > NO_TOKENS,
    startedAt,
    costUsd: toCost(costRow?.totalCostUSD),
    durationMs: toCost(costRow?.totalDuration),
    turnCount,
    ...(costRow?.hasUnknownModelCost === true ? { hasUnknownPrice: true } : {}),
    modelList,
    subagentList: fileList.flatMap((file) => toSubagentList(file, modelList)),
    deniedList: countDenials(
      [rowList, ...fileList.map((file) => file.transcript.rowList)].flatMap(listDeniedToolUses),
    ),
  };
};

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Every text a transcript may hold and the statistics may not.
export const PRIVATE_TEXT_LIST = [
  'ghp_0123456789abcdefghijklmnop',
  'Please review my salary',
  'here is the answer',
  '/tmp/very/private/path',
  'Review the spec of the raise',
];

const [SECRET, PROMPT, ANSWER, PRIVATE_PATH, DESCRIPTION] = PRIVATE_TEXT_LIST;

const MODEL = 'claude-opus-5-6';

export const createCostRow = (fieldMap = {}) => ({
  type: 'cost-state',
  totalCostUSD: 3,
  totalDuration: 60_000,
  hasUnknownModelCost: false,
  modelUsage: {
    [MODEL]: {
      inputTokens: 100,
      outputTokens: 200,
      cacheReadInputTokens: 1000,
      cacheCreationInputTokens: 180,
      cacheCreationEphemeral1hInputTokens: 100,
      costUSD: 3,
    },
  },
  ...fieldMap,
});

export const createAnswerRow = ({
  id = 'm1',
  at,
  usage = {},
  contentList = [],
  model = MODEL,
}) => ({
  type: 'assistant',
  timestamp: at,
  message: { id, model, usage, content: [{ type: 'text', text: ANSWER }, ...contentList] },
});

export const createDeniedRowList = ({
  id = 'tool-1',
  name = 'Bash',
  command = `cd ${PRIVATE_PATH} && TOKEN=${SECRET} rm -r ${PRIVATE_PATH}`,
} = {}) => [
  createAnswerRow({
    id: `ask-${id}`,
    at: '2026-12-28T10:00:01.000Z',
    contentList: [{ type: 'tool_use', id, name, input: { command } }],
  }),
  {
    type: 'user',
    timestamp: '2026-12-28T10:00:02.000Z',
    message: { content: [{ type: 'tool_result', tool_use_id: id, content: `denied: ${command}` }] },
    permissionDecision: { decision: 'reject', source: 'hook' },
  },
];

const createPromptRow = (timestamp = '2026-12-28T10:00:00.000Z') => ({
  type: 'user',
  timestamp,
  message: { content: PROMPT },
});

const writeRows = (filePath, rowList) =>
  writeFileSync(filePath, rowList.map((row) => JSON.stringify(row)).join('\n'));

export const seedTranscript = (
  projectDir,
  { sessionId = 'session-1', rowList = [createCostRow()], subagentList = [], startedAt } = {},
) => {
  const subagentDir = join(projectDir, sessionId, 'subagents');

  mkdirSync(subagentDir, { recursive: true });
  writeRows(join(projectDir, `${sessionId}.jsonl`), [createPromptRow(startedAt), ...rowList]);

  for (const [index, { type, rowList: agentRowList }] of subagentList.entries()) {
    writeRows(join(subagentDir, `agent-${index}.jsonl`), [createPromptRow(), ...agentRowList]);
    writeFileSync(
      join(subagentDir, `agent-${index}.meta.json`),
      JSON.stringify({ agentType: type, description: DESCRIPTION }),
    );
  }
};

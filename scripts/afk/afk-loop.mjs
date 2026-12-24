import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { execPath, stderr, stdout } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import {
  acquireLock,
  DEVSERVER_LOCK_NAME,
  getSharedLockDir,
  LockTimeoutError,
} from '../ops/machine-lock.mjs';
import { DIRECTIVE, formatDirective, parseDirective } from './afk-next.mjs';
import { getClaimState, heartbeatClaim, releaseClaim } from './claim.mjs';
import { AfkError, createUsageError, EXIT_CODE, parseItemNumber, runCli } from './cli.mjs';
import { postComment } from './comment.mjs';
import { REPO_ROOT } from './config.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import {
  evaluateGates,
  GATE_STATUS,
  listStoryHoldLabelList,
  MERGEABLE_GATE,
  WAITING_ON,
} from './gates.mjs';
import { checkHasLabelKey, moveLabel, NO_LABEL } from './labels.mjs';
import { assertAgentId, listAgentCommentList } from './markers.mjs';
import { getQueue, ROLE_QUEUE_MAP } from './queue.mjs';
import { getStoryBranchPrefix, readStoryRequirements } from './requirements.mjs';
import { appendLogEntry, readLogEntryList, sumDailyCost, sumItemCost } from './run-log.mjs';
import { unblockStories } from './unblock.mjs';

export const PHASE = {
  REVIEW: 'review',
  GATE: 'gate',
  FIX: 'fix',
  MERGE: 'merge',
};

export const STOP_REASON = {
  KILL_SWITCH: 'kill-switch',
  DAILY_CAP: 'daily-cap',
  STOP_DIRECTIVE: 'stop-directive',
  BROKEN_TICKS: 'broken-ticks',
  ONCE: 'once',
};

export const BROKEN_TICK_LIMIT = 3;
export const GATE_WAIT_SECONDS = 180;
export const MERGEABILITY_WAIT_LIMIT = 5;
export const LOCK_WAIT_SECONDS = 60;
export const TICK_TIMEOUT_MS = 7_200_000;
export const STOP_POLL_MS = 60_000;
export const DEVSERVER_LOCK_TIMEOUT_MS = 60_000;
export const DEVSERVER_PHASE_MAP = {
  'team-lead': [PHASE.REVIEW],
  'bug-fixer': [PHASE.REVIEW],
};

const BASE_BRANCH = 'main';
const BASE_REF = `origin/${BASE_BRANCH}`;
const WORKTREE_DIR_PARTS = ['.claude', 'worktrees'];
const AFK_DIR_NAME = '.afk';
const STOP_FILE_NAME = 'STOP';
const LOG_DIR_NAME = 'logs';
const NODE_MODULES_DIR_NAME = 'node_modules';
const INSTALL_COMMAND = ['pnpm', 'install', '--frozen-lockfile'];
const INSTALL_TIMEOUT_MS = 600_000;
const STATUS_KIND = 'status';
const REPORT_KIND = 'report';
const STORY_ROLE = 'team-lead';
const OPEN_STATE = 'open';
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;
const STDERR_TAIL_LENGTH = 2000;
const NOTIFY_TITLE = 'afk';
const SCRIPT_EXTENSION_PATTERN = /\.(?:mjs|cjs|js)$/;
const FATAL_GATE_LIST = ['open', 'author'];
const AUTO_MERGE_LABEL_KEY = 'story';
const SHORT_SHA_LENGTH = 7;
const MERGED_BY = { RUNNER: 'runner', HUMAN: 'human' };
const UI_FLAG = { YES: 'yes', NO: 'no' };
const UI_LINE_PATTERN = /^\s*UI:\s*(yes|no)\b/gim;

const writeError = (text) => stderr.write(text);

export const getWorktreePath = (mainRoot, agent) =>
  join(mainRoot, ...WORKTREE_DIR_PARTS, `afk-${agent}`);

export const getRuntimePaths = (mainRoot, agent) => {
  const afkDir = join(mainRoot, AFK_DIR_NAME);

  return {
    mainRoot,
    stopPath: join(afkDir, STOP_FILE_NAME),
    logDir: join(afkDir, LOG_DIR_NAME),
    worktreePath: getWorktreePath(mainRoot, agent),
  };
};

export const resolveMainRoot = (workingDir = REPO_ROOT) =>
  dirname(
    execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: workingDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim(),
  );

export const buildClaudeArgList = ({ role, agent, model, budgetUsd }) => [
  '-p',
  `/afk-${role} ${agent}`,
  '--output-format',
  'json',
  '--permission-mode',
  'auto',
  '--permission-prompts',
  'none',
  '--model',
  model,
  '--max-budget-usd',
  String(budgetUsd),
];

const parseJsonObject = (text) => {
  try {
    const value = JSON.parse(text);

    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

export const parseClaudeResult = (output) => {
  const text = (output ?? '').trim();
  const lastLine = text.split('\n').at(-1) ?? '';
  const json = parseJsonObject(text) ?? parseJsonObject(lastLine);

  if (json === null) {
    return null;
  }

  return {
    result: typeof json.result === 'string' ? json.result : '',
    costUsd: Number.isFinite(json.total_cost_usd) ? json.total_cost_usd : null,
    durationMs: typeof json.duration_ms === 'number' ? json.duration_ms : null,
    isError: json.is_error === true,
    subtype: json.subtype ?? null,
    sessionId: json.session_id ?? null,
    numTurns: json.num_turns ?? null,
  };
};

export const checkNeedsDevServer = (role, phase) =>
  (DEVSERVER_PHASE_MAP[role] ?? []).includes(phase);

export const parseUiFlag = (body) => {
  const match = [...(body ?? '').matchAll(UI_LINE_PATTERN)].at(-1);

  return match === undefined ? null : match[1].toLowerCase();
};

const checkIsUiReview = async ({ gh }, item) => {
  if (item?.statusCommentId === null || item?.statusCommentId === undefined) {
    return true;
  }

  const status = await gh.getComment(item.statusCommentId);

  // A status without a UI line (the bug fixer writes none today) falls back to taking the lock.

  return parseUiFlag(status.body) !== UI_FLAG.NO;
};

export const getPhaseModel = (roleConfig, phase) =>
  roleConfig.phaseModels?.[phase] ?? roleConfig.model;

export const runChildProcess = ({ command, argList, cwd, timeoutMs }) =>
  new Promise((resolve) => {
    const child = spawn(command, argList, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const stdoutChunkList = [];
    const stderrChunkList = [];
    let timedOut = false;
    const timer =
      timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            child.kill('SIGTERM');
          }, timeoutMs);
    const collect = () => ({
      stdout: Buffer.concat(stdoutChunkList).toString('utf8'),
      stderr: Buffer.concat(stderrChunkList).toString('utf8'),
    });

    child.stdout.on('data', (chunk) => stdoutChunkList.push(chunk));
    child.stderr.on('data', (chunk) => stderrChunkList.push(chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ exitCode: null, signal: null, timedOut, ...collect(), stderr: error.message });
    });
    child.on('close', (exitCode, signal) => {
      clearTimeout(timer);
      resolve({ exitCode, signal, timedOut, ...collect() });
    });
  });

export const buildNotifyCommand = ({ command, mainRoot, title, message }) => {
  const resolvedCommand = isAbsolute(command) ? command : join(mainRoot, command);
  const argList = ['--title', title, '--message', message];

  return SCRIPT_EXTENSION_PATTERN.test(command)
    ? { command: execPath, argList: [resolvedCommand, ...argList] }
    : { command: resolvedCommand, argList };
};

const createNotifier =
  ({ config, mainRoot, runProcess }) =>
  async ({ title, message }) => {
    const { command, argList } = buildNotifyCommand({
      command: config.notify.command,
      mainRoot,
      title,
      message,
    });
    const result = await runProcess({ command, argList, cwd: mainRoot });

    if (result.exitCode !== 0) {
      writeError(`afk-loop: notify command failed: ${result.stderr.trim()}\n`);
    }
  };

const createDevServerLocker =
  ({ mainRoot }) =>
  ({ purpose }) =>
    acquireLock({
      lockDir: getSharedLockDir(mainRoot),
      name: DEVSERVER_LOCK_NAME,
      purpose,
      timeoutMs: DEVSERVER_LOCK_TIMEOUT_MS,
      onWait: (owner) =>
        writeError(`afk-loop: dev-server lock held by pid ${owner.pid} (${owner.purpose})\n`),
    });

export const createRunnerDeps = ({ agent, dryRun }) => {
  const ctx = createContext({ dryRun });
  const mainRoot = resolveMainRoot();

  return {
    ctx,
    dryRun,
    paths: getRuntimePaths(mainRoot, agent),
    runProcess: runChildProcess,
    notify: createNotifier({ config: ctx.config, mainRoot, runProcess: runChildProcess }),
    acquireDevServerLock: createDevServerLocker({ mainRoot }),
    pause: (milliseconds) => wait(milliseconds),
    writeLine: (entry) => stdout.write(`${JSON.stringify(entry)}\n`),
  };
};

const runStep = async (deps, [command, ...argList], { cwd, timeoutMs }) => {
  const result = await deps.runProcess({
    command,
    argList,
    cwd,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });

  if (result.exitCode !== 0) {
    const reason = result.timedOut ? 'timed out' : `exited with ${result.exitCode}`;

    throw new AfkError({
      code: `${command}-failed`,
      message: `${command} ${argList.join(' ')} ${reason}: ${result.stderr.trim()}`,
    });
  }

  return result.stdout;
};

export const ensureWorktree = async (deps) => {
  const { worktreePath, mainRoot } = deps.paths;
  const hasWorktree = existsSync(worktreePath);

  if (hasWorktree && existsSync(join(worktreePath, NODE_MODULES_DIR_NAME))) {
    return { path: worktreePath, created: false };
  }

  const gitCommandList = hasWorktree
    ? []
    : [
        ['git', 'fetch', 'origin', BASE_BRANCH],
        ['git', 'worktree', 'add', '--detach', worktreePath, BASE_REF],
      ];

  if (deps.dryRun) {
    return {
      path: worktreePath,
      created: false,
      plannedCommandList: [...gitCommandList, INSTALL_COMMAND],
    };
  }

  for (const gitCommand of gitCommandList) {
    await runStep(deps, gitCommand, { cwd: mainRoot });
  }

  await runStep(deps, INSTALL_COMMAND, { cwd: worktreePath, timeoutMs: INSTALL_TIMEOUT_MS });

  return { path: worktreePath, created: !hasWorktree, installed: true };
};

const removeWorktree = async (deps) => {
  if (deps.dryRun || !existsSync(deps.paths.worktreePath)) {
    return { removed: false };
  }

  const result = await deps.runProcess({
    command: 'git',
    argList: ['worktree', 'remove', deps.paths.worktreePath],
    cwd: deps.paths.mainRoot,
  });

  return result.exitCode === 0
    ? { removed: true }
    : { removed: false, error: result.stderr.trim() };
};

const postStatus = (ctx, { number, role, agent, phase, round, conflict, body }) =>
  postComment(ctx, {
    number,
    marker: { role, agent, kind: STATUS_KIND, phase, ...(round > 0 ? { round } : {}), conflict },
    body,
  });

const escalateToHuman = async (deps, { item, agent, reason }) => {
  const { ctx } = deps;
  const current = await ctx.gh.getIssue(item.number);

  if (!checkHasLabelKey(current, ctx.config, 'needsHuman')) {
    await moveLabel(ctx, { number: item.number, from: NO_LABEL, to: 'needsHuman' });
  }

  const release = item.held
    ? await releaseClaim(ctx, { number: item.number, agent, reason })
    : null;

  return {
    directive: { kind: DIRECTIVE.HUMAN, reason: `#${item.number}: ${reason}` },
    needsHuman: true,
    released: release?.ok ?? false,
  };
};

const refreshHeartbeatIfDue = async ({ ctx }, { item, agent }) => {
  const { config, gh, now } = ctx;
  const { holder } = getClaimState({
    commentList: await gh.listComments(item.number),
    config,
    now: now(),
  });
  const ageMs = holder === null ? Infinity : now().getTime() - Date.parse(holder.at);

  if (holder?.agent === agent && ageMs < config.claim.heartbeatMinutes * MS_PER_MINUTE) {
    return { ok: true, refreshed: false };
  }

  const result = await heartbeatClaim(ctx, { number: item.number, agent });

  return { ...result, refreshed: result.ok };
};

export const findStoryPull = async (ctx, number) => {
  const prefix = getStoryBranchPrefix(ctx.config, number);
  const pullList = (await ctx.gh.listOpenPulls()).filter(
    (pull) =>
      pull.head.ref.startsWith(prefix) && pull.head.repo?.full_name === pull.base.repo?.full_name,
  );

  if (pullList.length === 1) {
    return { pull: pullList[0] };
  }

  return {
    openCount: pullList.length,
    problem:
      pullList.length === 0
        ? `no open PR from a ${prefix}* branch`
        : `${pullList.length} open PRs from ${prefix}* branches`,
  };
};

export const findMergedStoryPull = async (ctx, number) => {
  const prefix = getStoryBranchPrefix(ctx.config, number);
  const pullList = (await ctx.gh.listRecentClosedPulls()).filter(
    (pull) =>
      pull.head.ref.startsWith(prefix) &&
      pull.head.repo?.full_name === pull.base.repo?.full_name &&
      typeof pull.merged_at === 'string',
  );

  return (
    pullList.toSorted(
      (left, right) => Date.parse(right.merged_at) - Date.parse(left.merged_at),
    )[0] ?? null
  );
};

export const checkMayAutoMerge = (config, item) =>
  config.autoMerge === true &&
  (item.labelList ?? []).some(
    (labelName) => labelName.toLowerCase() === config.labels[AUTO_MERGE_LABEL_KEY].toLowerCase(),
  );

const finishMergedStory = async (deps, { agent, item, pull, headSha, mergedBy }) => {
  const { ctx } = deps;
  const issue = await ctx.gh.getIssue(item.number);

  if (issue.state === OPEN_STATE) {
    await ctx.gh.closeIssue(item.number);
  }

  const unblock = await unblockStories(ctx);
  const release = await releaseClaim(ctx, {
    number: item.number,
    agent,
    reason:
      mergedBy === MERGED_BY.HUMAN
        ? `#${pull.number} was merged by a human`
        : `merged in #${pull.number}`,
  });
  const worktree = await removeWorktree(deps);

  return {
    directive: { kind: DIRECTIVE.CONTINUE },
    merge: {
      pr: pull.number,
      headSha,
      mergedBy,
      unblockedList: unblock.unblockedList,
      released: release.ok,
      worktree,
    },
  };
};

const finishIfMergedByHuman = async (deps, { agent, item }) => {
  const pull = await findMergedStoryPull(deps.ctx, item.number);

  return pull === null
    ? null
    : finishMergedStory(deps, {
        agent,
        item,
        pull,
        headSha: pull.head.sha,
        mergedBy: MERGED_BY.HUMAN,
      });
};

const runClosedItem = async (deps, { agent, item }) =>
  (await finishIfMergedByHuman(deps, { agent, item })) ?? {
    directive: {
      kind: DIRECTIVE.STOP,
      reason: `#${item.number} is closed under a claim of ${agent} and has no merged PR from a ${getStoryBranchPrefix(deps.ctx.config, item.number)}* branch`,
    },
  };

const resolveStoryPull = async (deps, { agent, item }) => {
  const { pull, problem, openCount } = await findStoryPull(deps.ctx, item.number);

  if (problem === undefined) {
    return { pull };
  }

  const finished = openCount === 0 ? await finishIfMergedByHuman(deps, { agent, item }) : null;

  return {
    result: finished ?? {
      directive: { kind: DIRECTIVE.STOP, reason: `#${item.number}: ${problem}` },
    },
  };
};

const countMergeabilityWaits = (logDir, number) => {
  const entryList = readLogEntryList(logDir).filter((entry) => entry.item === number);
  const lastOtherIndex = entryList.findLastIndex(
    (entry) => entry.gates?.waitingOnList?.includes(WAITING_ON.GITHUB) !== true,
  );

  return entryList.length - 1 - lastOtherIndex;
};

const getPendingDirective = (deps, { item, pull, waitingOnList }) => {
  if (waitingOnList.includes(WAITING_ON.HUMAN)) {
    return { kind: DIRECTIVE.HUMAN, reason: `PR #${pull.number} waits on a human` };
  }

  const isStuckOnGithub =
    waitingOnList.includes(WAITING_ON.GITHUB) &&
    countMergeabilityWaits(deps.paths.logDir, item.number) + 1 >= MERGEABILITY_WAIT_LIMIT;

  return isStuckOnGithub
    ? {
        kind: DIRECTIVE.HUMAN,
        reason: `PR #${pull.number}: GitHub has not said for ${MERGEABILITY_WAIT_LIMIT} ticks or more whether it can be merged`,
      }
    : { kind: DIRECTIVE.WAIT, seconds: GATE_WAIT_SECONDS };
};

const getNextConflictRound = async ({ gh, config }, item) => {
  const conflictStatusList = listAgentCommentList(
    await gh.listComments(item.number),
    config.humans,
  ).filter(
    ({ comment, marker }) =>
      comment.id > item.claimCommentId &&
      marker.kind === STATUS_KIND &&
      marker.phase === PHASE.FIX &&
      marker.conflict !== undefined,
  );

  return conflictStatusList.length + 1;
};

// A conflict comes from what others merged, so it spends no fix round of the story. It has its own
// counter with the same limit, or a story could merge `main` for ever.
const startConflictRound = async (deps, { role, agent, item, pull, gates }) => {
  const { ctx } = deps;
  const limit = ctx.config.retries.fixRounds;
  const conflict = await getNextConflictRound(ctx, item);

  if (conflict > limit) {
    return {
      ...(await escalateToHuman(deps, {
        item,
        agent,
        reason: `PR #${pull.number} conflicts with ${BASE_BRANCH} again after ${limit} conflict rounds`,
      })),
      gates,
    };
  }

  await postStatus(ctx, {
    number: item.number,
    role,
    agent,
    phase: PHASE.FIX,
    round: item.round ?? 0,
    conflict,
    body: `#${pull.number} has a merge conflict with \`${BASE_BRANCH}\` at ${gates.headSha}. Next phase: fix, conflict round ${conflict} of ${limit}: merge \`${BASE_REF}\` into the branch. It does not count as a fix round.`,
  });

  return { directive: { kind: DIRECTIVE.CONTINUE }, gates };
};

const runGatePhase = async (deps, { role, agent, item }) => {
  const { ctx } = deps;
  const heartbeat = await refreshHeartbeatIfDue(deps, { item, agent });

  if (!heartbeat.ok) {
    return {
      directive: { kind: DIRECTIVE.STOP, reason: `#${item.number}: heartbeat ${heartbeat.reason}` },
    };
  }

  const { pull, result } = await resolveStoryPull(deps, { agent, item });

  if (result !== undefined) {
    return result;
  }

  const gates = await evaluateGates(ctx, { number: pull.number });
  const summary = { pr: pull.number, headSha: gates.headSha, result: gates.result };
  const round = item.round ?? 0;

  if (gates.result === GATE_STATUS.PASS) {
    const mayAutoMerge = checkMayAutoMerge(ctx.config, item);

    if (item.phase !== PHASE.MERGE) {
      await postStatus(ctx, {
        number: item.number,
        role,
        agent,
        phase: PHASE.MERGE,
        round,
        body: mayAutoMerge
          ? `Gates pass on #${pull.number} at ${gates.headSha}. Next phase: merge.`
          : `Gates pass on #${pull.number} at ${gates.headSha}. Auto-merge is off for this item: the PR waits for a human to merge it; the runner then closes the story, unblocks its dependents and releases the claim.`,
      });
    }

    return mayAutoMerge
      ? { directive: { kind: DIRECTIVE.CONTINUE }, gates: summary }
      : {
          directive: {
            kind: DIRECTIVE.HUMAN,
            reason: `PR #${pull.number} passed every gate at ${gates.headSha.slice(0, SHORT_SHA_LENGTH)} and is ready for a human merge`,
          },
          gates: { ...summary, readyForHumanMerge: true },
        };
  }

  const failedList = gates.gateList.filter((gate) => gate.status === GATE_STATUS.FAIL);
  const fatalGate = failedList.find((gate) => FATAL_GATE_LIST.includes(gate.gate));
  const holdLabelList = listStoryHoldLabelList(gates);

  // The human took the story out of the agent's hands, so a failed gate starts no fix either.
  if (holdLabelList.length > 0 && fatalGate === undefined) {
    return {
      directive: {
        kind: DIRECTIVE.HUMAN,
        reason: `#${item.number} carries "${holdLabelList.join('", "')}": it stays as it is until the label is removed`,
      },
      gates: { ...summary, waitingOnList: gates.waitingOnList },
    };
  }

  if (gates.result === GATE_STATUS.PENDING) {
    const { waitingOnList } = gates;

    return {
      directive: getPendingDirective(deps, { item, pull, waitingOnList }),
      gates: { ...summary, waitingOnList },
    };
  }

  const failedNameList = failedList.map((gate) => gate.gate);

  if (fatalGate !== undefined) {
    return {
      directive: {
        kind: DIRECTIVE.STOP,
        reason: `PR #${pull.number}: the ${fatalGate.gate} gate failed`,
      },
      gates: { ...summary, failedList: failedNameList },
    };
  }

  const hasConflict = failedNameList.includes(MERGEABLE_GATE);

  if (hasConflict && failedNameList.length === 1) {
    return startConflictRound(deps, {
      role,
      agent,
      item,
      pull,
      gates: { ...summary, failedList: failedNameList },
    });
  }

  const nextRound = round + 1;

  if (nextRound > ctx.config.retries.fixRounds) {
    return {
      ...(await escalateToHuman(deps, {
        item,
        agent,
        reason: `gates still fail after ${ctx.config.retries.fixRounds} fix rounds`,
      })),
      gates: { ...summary, failedList: failedNameList },
    };
  }

  await postStatus(ctx, {
    number: item.number,
    role,
    agent,
    phase: PHASE.FIX,
    round: nextRound,
    body: `Gates fail on #${pull.number} (${failedNameList.join(', ')}). Next phase: fix, round ${nextRound} of ${ctx.config.retries.fixRounds}.${hasConflict ? ` The branch has a merge conflict with \`${BASE_BRANCH}\`: merge \`${BASE_REF}\` into it first.` : ''}`,
  });

  return {
    directive: { kind: DIRECTIVE.CONTINUE },
    gates: { ...summary, failedList: failedNameList },
  };
};

const runMergePhase = async (deps, { role, agent, item }) => {
  const { ctx } = deps;
  const { pull, result } = await resolveStoryPull(deps, { agent, item });

  if (result !== undefined) {
    return result;
  }

  const gates = await evaluateGates(ctx, { number: pull.number });

  if (gates.result !== GATE_STATUS.PASS) {
    await postStatus(ctx, {
      number: item.number,
      role,
      agent,
      phase: PHASE.GATE,
      round: item.round ?? 0,
      body: `Gates on #${pull.number} are ${gates.result} at ${gates.headSha}; back to the gate phase.`,
    });

    return {
      directive: { kind: DIRECTIVE.CONTINUE },
      gates: { pr: pull.number, headSha: gates.headSha, result: gates.result },
    };
  }

  await ctx.gh.mergePull({ number: pull.number, headSha: gates.headSha });

  return finishMergedStory(deps, {
    agent,
    item,
    pull,
    headSha: gates.headSha,
    mergedBy: MERGED_BY.RUNNER,
  });
};

const buildBrokenResult = (reason, fieldMap = {}) => ({
  directive: null,
  broken: reason,
  ...fieldMap,
});

const runModelTick = async (deps, { role, agent, item, phase }) => {
  const { ctx } = deps;
  const roleConfig = ctx.config.roles[role];
  const model = getPhaseModel(roleConfig, phase);
  const argList = buildClaudeArgList({ role, agent, model, budgetUsd: roleConfig.tickBudgetUsd });
  const needsDevServer = checkNeedsDevServer(role, phase) && (await checkIsUiReview(ctx, item));
  const plan = {
    model,
    command: ['claude', ...argList],
    cwd: deps.paths.worktreePath,
    devServerLock: needsDevServer,
  };

  if (deps.dryRun) {
    return { directive: null, plan };
  }

  let lock = null;

  if (needsDevServer) {
    try {
      lock = await deps.acquireDevServerLock({ purpose: `afk ${agent} ${phase} visual QA` });
    } catch (error) {
      if (error instanceof LockTimeoutError) {
        return { directive: { kind: DIRECTIVE.WAIT, seconds: LOCK_WAIT_SECONDS }, model };
      }

      throw error;
    }
  }

  let processResult;

  try {
    processResult = await deps.runProcess({
      command: 'claude',
      argList,
      cwd: deps.paths.worktreePath,
      timeoutMs: TICK_TIMEOUT_MS,
    });
  } finally {
    lock?.release();
  }

  const parsed = parseClaudeResult(processResult.stdout);
  // T-94: a tick that ran but reported no cost (a hang, output that is not JSON, a result
  // without total_cost_usd) is charged at its tick budget, the most it may cost, and flagged;
  // counting it as 0 would let the story and daily caps miss it. A start-up failure (non-zero
  // exit, no output, no timeout) did no model work: flagged, but charged 0, so an expired
  // login cannot push a story over its cap before the broken-tick stop.
  const isCostUnknown = typeof parsed?.costUsd !== 'number';
  const isStartupFailure =
    processResult.exitCode !== 0 &&
    !processResult.timedOut &&
    (processResult.stdout ?? '').trim() === '';
  const unknownCostUsd = isStartupFailure ? 0 : roleConfig.tickBudgetUsd;
  const fieldMap = {
    model,
    costUsd: isCostUnknown ? unknownCostUsd : parsed.costUsd,
    ...(isCostUnknown ? { costUnknown: true } : {}),
    durationMs: parsed?.durationMs ?? null,
    exitCode: processResult.exitCode,
    subtype: parsed?.subtype ?? null,
    sessionId: parsed?.sessionId ?? null,
  };

  if (processResult.timedOut) {
    return buildBrokenResult('timeout', fieldMap);
  }

  if (parsed === null) {
    return buildBrokenResult('no-json-result', {
      ...fieldMap,
      stderrTail: processResult.stderr.slice(-STDERR_TAIL_LENGTH),
    });
  }

  if (parsed.isError) {
    return buildBrokenResult(`error-result:${parsed.subtype}`, fieldMap);
  }

  const directive = parseDirective(parsed.result);

  return directive === null
    ? buildBrokenResult('no-directive', fieldMap)
    : { directive, ...fieldMap };
};

const NO_CRITERIA_REASON = 'the story has no list under "## Acceptance criteria"';

// Checked before the first paid tick: the code reviewer gives no verdict on a story without
// criteria, so its work could never merge.
const rejectStoryWithoutCriteria = async (deps, { role, agent, item }) => {
  if (role !== STORY_ROLE || item.held || item.takeover !== undefined) {
    return null;
  }

  const requirements = await readStoryRequirements(deps.ctx, { number: item.number });

  if (requirements === null || requirements.hasCriteria) {
    return null;
  }

  await postComment(deps.ctx, {
    number: item.number,
    marker: { role, agent, kind: REPORT_KIND },
    body: `Not started: ${NO_CRITERIA_REASON}. Add the criteria to the issue body, then remove \`${deps.ctx.config.labels.needsHuman}\`.`,
  });

  return escalateToHuman(deps, { item, agent, reason: NO_CRITERIA_REASON });
};

export const runTick = async (deps, { role, agent }) => {
  const { ctx } = deps;
  const worktree = await ensureWorktree(deps);
  const queue = await getQueue(ctx, { role, agent });
  const { item } = queue;
  const base = { worktree, queue };

  if (item === null && (queue.backpressure === undefined || queue.backpressure.mustWait)) {
    return { ...base, item: null, phase: null, directive: { kind: DIRECTIVE.IDLE } };
  }

  const phase = item?.phase ?? null;
  const fieldMap = { ...base, item: item?.number ?? null, phase };

  if (item?.held && item.closed) {
    return { ...fieldMap, ...(await runClosedItem(deps, { agent, item })) };
  }

  if (item?.held && phase === PHASE.MERGE && checkMayAutoMerge(ctx.config, item)) {
    return { ...fieldMap, ...(await runMergePhase(deps, { role, agent, item })) };
  }

  if (item?.held && (phase === PHASE.GATE || phase === PHASE.MERGE)) {
    return { ...fieldMap, ...(await runGatePhase(deps, { role, agent, item })) };
  }

  if (item !== null) {
    const rejection = await rejectStoryWithoutCriteria(deps, { role, agent, item });

    if (rejection !== null) {
      return { ...fieldMap, ...rejection };
    }

    const itemCost = sumItemCost(readLogEntryList(deps.paths.logDir), item.number);

    if (itemCost >= ctx.config.budgets.storyUsd) {
      return {
        ...fieldMap,
        ...(await escalateToHuman(deps, {
          item,
          agent,
          reason: `logged cost ${itemCost.toFixed(2)} USD reached budgets.storyUsd ${ctx.config.budgets.storyUsd}`,
        })),
      };
    }
  }

  return { ...fieldMap, ...(await runModelTick(deps, { role, agent, item, phase })) };
};

const notifySafely = async (deps, message) => {
  try {
    await deps.notify({ title: NOTIFY_TITLE, message });
  } catch (error) {
    writeError(`afk-loop: notify failed: ${error.message}\n`);
  }
};

const checkWaitsOnlyOnGithub = ({ directive, gates }) =>
  directive?.kind === DIRECTIVE.WAIT &&
  gates?.waitingOnList?.length === 1 &&
  gates.waitingOnList[0] === WAITING_ON.GITHUB;

const pauseUnlessStopped = async (deps, milliseconds) => {
  let remainingMs = milliseconds;

  while (remainingMs > 0 && !existsSync(deps.paths.stopPath)) {
    const stepMs = Math.min(remainingMs, STOP_POLL_MS);

    await deps.pause(stepMs);
    remainingMs -= stepMs;
  }
};

const toLogEntry = ({ at, role, instance, agent, tick, durationMs }) => ({
  at: at.toISOString(),
  role,
  instance,
  agent,
  item: tick.item ?? null,
  phase: tick.phase ?? null,
  model: tick.model ?? null,
  costUsd: tick.costUsd ?? 0,
  ...(tick.costUnknown === true ? { costUnknown: true } : {}),
  durationMs: tick.durationMs ?? durationMs,
  directive: tick.directive === null ? null : formatDirective(tick.directive),
  ...(tick.broken === undefined ? {} : { broken: tick.broken }),
  ...(tick.exitCode === undefined ? {} : { exitCode: tick.exitCode }),
  ...(tick.subtype === undefined || tick.subtype === null ? {} : { subtype: tick.subtype }),
  ...(tick.sessionId === undefined || tick.sessionId === null ? {} : { sessionId: tick.sessionId }),
  ...(tick.stderrTail === undefined ? {} : { stderrTail: tick.stderrTail }),
  ...(tick.gates === undefined ? {} : { gates: tick.gates }),
  ...(tick.merge === undefined ? {} : { merge: tick.merge }),
});

export const runLoop = async (deps, { role, instance, once = false }) => {
  const { ctx, paths } = deps;
  const agent = `${role}-${instance}`;
  const backoffList = ctx.config.backoffMinutes;
  const finish = (reason, exitCode, fieldMap = {}) => ({
    output: { ok: exitCode === EXIT_CODE.OK, role, agent, reason, tickCount, ...fieldMap },
    exitCode,
  });
  let tickCount = 0;
  let brokenCount = 0;
  let backoffStep = 0;
  let lastNotice = null;

  for (;;) {
    if (existsSync(paths.stopPath)) {
      return finish(STOP_REASON.KILL_SWITCH, EXIT_CODE.OK);
    }

    const dailyCost = sumDailyCost(readLogEntryList(paths.logDir), ctx.now());

    if (dailyCost >= ctx.config.budgets.dailyUsd) {
      const reason = `today's cost ${dailyCost.toFixed(2)} USD reached budgets.dailyUsd ${ctx.config.budgets.dailyUsd}`;
      const entry = toLogEntry({
        at: ctx.now(),
        role,
        instance,
        agent,
        tick: { directive: { kind: DIRECTIVE.STOP, reason } },
        durationMs: 0,
      });

      appendLogEntry(paths.logDir, agent, entry);
      deps.writeLine(entry);
      await notifySafely(deps, `${agent} stopped: ${reason}`);

      return finish(STOP_REASON.DAILY_CAP, EXIT_CODE.REFUSED, { dailyCostUsd: dailyCost });
    }

    const startedAt = ctx.now();
    let tick;

    try {
      tick = await runTick(deps, { role, agent });
    } catch (error) {
      tick = buildBrokenResult(`crash: ${error.message}`);
    }

    const entry = toLogEntry({
      at: startedAt,
      role,
      instance,
      agent,
      tick,
      durationMs: ctx.now().getTime() - startedAt.getTime(),
    });

    tickCount += 1;
    appendLogEntry(paths.logDir, agent, entry);
    deps.writeLine(entry);

    if (tick.broken === undefined) {
      brokenCount = 0;
    } else {
      brokenCount += 1;

      if (brokenCount >= BROKEN_TICK_LIMIT) {
        await notifySafely(
          deps,
          `${agent} stopped: ${BROKEN_TICK_LIMIT} broken ticks in a row (${tick.broken})`,
        );

        return finish(STOP_REASON.BROKEN_TICKS, EXIT_CODE.FAILURE, { lastTick: entry });
      }
    }

    const directive = tick.directive ?? { kind: DIRECTIVE.IDLE };

    if (directive.kind === DIRECTIVE.STOP) {
      await notifySafely(deps, `${agent} stopped: ${directive.reason}`);

      return finish(STOP_REASON.STOP_DIRECTIVE, EXIT_CODE.REFUSED, { lastTick: entry });
    }

    if (directive.kind === DIRECTIVE.HUMAN) {
      const notice = directive.reason;

      if (notice !== lastNotice) {
        await notifySafely(deps, `${agent} needs a human: ${notice}`);
      }

      lastNotice = notice;
    } else if (!checkWaitsOnlyOnGithub(tick)) {
      lastNotice = null;
    }

    if (once) {
      return finish(
        STOP_REASON.ONCE,
        tick.broken === undefined ? EXIT_CODE.OK : EXIT_CODE.FAILURE,
        { lastTick: entry },
      );
    }

    if (directive.kind === DIRECTIVE.CONTINUE) {
      backoffStep = 0;
    } else if (directive.kind === DIRECTIVE.WAIT) {
      backoffStep = 0;
      await pauseUnlessStopped(deps, directive.seconds * MS_PER_SECOND);
    } else {
      await pauseUnlessStopped(deps, backoffList[backoffStep] * MS_PER_MINUTE);
      backoffStep = Math.min(backoffStep + 1, backoffList.length - 1);
    }
  }
};

export const planTick = async (deps, { role, instance }) => {
  const agent = `${role}-${instance}`;
  const tick = await runTick(deps, { role, agent });

  return withDryRunReport(deps.ctx, {
    ok: true,
    role,
    agent,
    worktree: tick.worktree,
    queue: tick.queue,
    item: tick.item ?? null,
    phase: tick.phase ?? null,
    ...(tick.plan === undefined ? {} : { modelCommand: tick.plan }),
    directive: tick.directive === null ? null : formatDirective(tick.directive),
    ...(tick.gates === undefined ? {} : { gates: tick.gates }),
    ...(tick.merge === undefined ? {} : { merge: tick.merge }),
  });
};

const USAGE = 'usage: afk-loop.mjs <role> [--instance <n>] [--once] [--dry-run]';

export const main = async (argList, createDeps = createRunnerDeps) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      instance: { type: 'string', default: '1' },
      once: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [role] = positionals;

  if (role === undefined) {
    throw createUsageError(USAGE);
  }

  const instance = parseItemNumber(values.instance, 'instance');
  const agent = `${role}-${instance}`;
  const deps = createDeps({ agent, dryRun: values['dry-run'] });
  const { config } = deps.ctx;

  if (ROLE_QUEUE_MAP[role] === undefined || config.roles[role] === undefined) {
    throw createUsageError(`"${role}" is not a runnable role; ${USAGE}`);
  }

  assertAgentId(agent, config);

  if (typeof config.roles[role].tickBudgetUsd !== 'number') {
    throw new AfkError({
      code: 'no-tick-budget',
      message: `role "${role}" has no tickBudgetUsd in afk.config.json; the runner refuses to start a role without a per-tick budget (spec §5)`,
      exitCode: EXIT_CODE.USAGE,
    });
  }

  if (values['dry-run']) {
    return { output: await planTick(deps, { role, instance }) };
  }

  return runLoop(deps, { role, instance, once: values.once });
};

if (import.meta.main) {
  await runCli(main);
}

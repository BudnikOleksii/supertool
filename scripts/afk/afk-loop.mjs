import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import process, { env as processEnv, execPath, pid, stderr, stdout } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { EMPTY_LENGTH, NEXT_INDEX_OFFSET } from '../ops/changed-areas.mjs';
import {
  acquireLock,
  checkIsProcessAlive,
  DEVSERVER_LOCK_NAME,
  getSharedLockDir,
  LockTimeoutError,
  MS_PER_SECOND,
} from '../ops/machine-lock.mjs';
import { addWorktree, buildAddWorktreeCommand } from './add-worktree.mjs';
import { DIRECTIVE, formatDirective, parseDirective } from './afk-next.mjs';
import { runChildProcess, runStep, stopRunningChildren } from './child-process.mjs';
import { claimItem, getClaimState, heartbeatClaim, releaseClaim } from './claim.mjs';
import {
  AfkError,
  createRefusal,
  createUsageError,
  EXIT_CODE,
  parseItemNumber,
  runCli,
} from './cli.mjs';
import { postComment } from './comment.mjs';
import { REPO_ROOT } from './config.mjs';
import { COUNT_STEP, FIRST_INDEX, LAST_INDEX, MS_PER_MINUTE } from './constants.mjs';
import { createContext, PINNED_ITEM_ENV_NAME, withDryRunReport } from './context.mjs';
import {
  evaluateGates,
  GATE_STATUS,
  listStoryHoldLabelList,
  MERGEABLE_GATE,
  PULL_TYPE,
  WAITING_ON,
} from './gates.mjs';
import { checkHasLabelKey, moveLabel, NO_LABEL } from './labels.mjs';
import { assertAgentId, listAgentCommentList } from './markers.mjs';
import { createPrdStories, INVALID_PRD_CODE, readPullPrd } from './prds.mjs';
import { getQueue, ROLE_QUEUE_MAP } from './queue.mjs';
import { removeLostScratch } from './remove-lost-scratch.mjs';
import { getStoryBranchPrefix, readStoryRequirements } from './requirements.mjs';
import {
  appendLogEntry,
  NO_COST_USD,
  readLogEntryList,
  sumDailyCost,
  sumItemCost,
} from './run-log.mjs';
import {
  BASE_BRANCH,
  BASE_REF,
  INSTALL_COMMAND,
  INSTALL_TIMEOUT_MS,
  updateRunnerCode,
} from './runner-checkout.mjs';
import { unblockStories } from './unblock.mjs';
import { getProjectsDir, recordTick } from './usage-store.mjs';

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
  UPDATE_FAILED: 'update-failed',
  SIGNAL: 'signal',
  ONCE: 'once',
};

export const BROKEN_TICK_LIMIT = 3;
export const GATE_WAIT_SECONDS = 180;
export const MERGEABILITY_WAIT_LIMIT = 5;
export const CHECK_RESTART_LIMIT = 3;
export const LOCK_WAIT_SECONDS = 60;
export const TICK_TIMEOUT_MS = 7_200_000;
export const STOP_POLL_MS = 60_000;
export const DEVSERVER_LOCK_TIMEOUT_MS = 60_000;
// The hunter has no item, so its tick has no phase.
const NO_PHASE = null;
export const DEVSERVER_PHASE_MAP = {
  'team-lead': [PHASE.REVIEW],
  'bug-hunter': [NO_PHASE],
};

const WORKTREE_DIR_PARTS = ['.claude', 'worktrees'];
const AFK_DIR_NAME = '.afk';
const STOP_FILE_NAME = 'STOP';
const LOG_DIR_NAME = 'logs';
const STATS_DIR_NAME = 'stats';
const NODE_MODULES_DIR_NAME = 'node_modules';
const MCP_CONFIG_FILE_NAME = '.mcp.json';
const TICK_EFFORT = 'medium';
const STATUS_KIND = 'status';
const REPORT_KIND = 'report';
const STORY_ROLE = 'team-lead';
const CONCEPT_ROLE = 'product-manager';
const OPEN_STATE = 'open';
const NO_ROUND = 0;
const NO_BROKEN_TICKS = 0;
const SINGLE_ITEM_COUNT = 1;
const USD_FRACTION_DIGITS = 2;
// A process that catches a signal exits with 128 + the number of the signal.
const SIGNAL_EXIT_CODE_BASE = 128;
const SIGNAL_NUMBER_MAP = { SIGHUP: 1, SIGINT: 2, SIGTERM: 15 };
const LOOP_STATE_ENV_NAME = 'AFK_LOOP_STATE';
const NO_LOCK_WAIT_MS = 0;
const NO_PAUSE_MS = 0;
const STDERR_TAIL_LENGTH = 2000;
const NOTIFY_TITLE = 'afk';
const SCRIPT_EXTENSION_PATTERN = /\.(?:mjs|cjs|js)$/;
const FATAL_GATE_SET = new Set(['open', 'author']);
const AUTO_MERGE_LABEL_KEY = 'story';
const SHORT_SHA_LENGTH = 7;
const MERGED_BY = { RUNNER: 'runner', HUMAN: 'human' };
const UI_FLAG = { YES: 'yes', NO: 'no' };
const UI_LINE_PATTERN = /^[ \t]*UI:[ \t]*(?<flag>yes|no)\b/gim;

const writeError = (text) => stderr.write(text);

export const getWorktreePath = (mainRoot, agent) =>
  join(mainRoot, ...WORKTREE_DIR_PARTS, `afk-${agent}`);

export const getRuntimePaths = (mainRoot, agent) => {
  const afkDir = join(mainRoot, AFK_DIR_NAME);

  return {
    mainRoot,
    stopPath: join(afkDir, STOP_FILE_NAME),
    logDir: join(afkDir, LOG_DIR_NAME),
    statsDir: join(afkDir, STATS_DIR_NAME),
    worktreePath: getWorktreePath(mainRoot, agent),
    runnerPath: getWorktreePath(mainRoot, `runner-${agent}`),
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

/*
 * A tick loads the setup of the project only (spec §12, T-128): no user settings, skills, plugins
 * or hooks, and no MCP server outside `.mcp.json`.
 * `--mcp-config` takes several values, so it stays last.
 */
export const buildClaudeArgList = ({ role, agent, model, budgetUsd, hasMcpConfig }) => [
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
  '--effort',
  TICK_EFFORT,
  '--setting-sources',
  'project',
  '--strict-mcp-config',
  ...(hasMcpConfig ? ['--mcp-config', MCP_CONFIG_FILE_NAME] : []),
];

const CLAUDE_ENV_MAP = {
  ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
};

// T-131: the queue of the tick offers this item only, so the role works on the item that is logged.
const buildTickEnvMap = (item) => ({
  ...CLAUDE_ENV_MAP,
  ...(item === null ? {} : { [PINNED_ITEM_ENV_NAME]: String(item) }),
});

export const buildClaudeEnv = (
  { CLAUDE_CODE_EFFORT_LEVEL: _personalEffort, [PINNED_ITEM_ENV_NAME]: _outerItem, ...env },
  { item = null } = {},
) => ({
  ...env,
  ...buildTickEnvMap(item),
});

const parseJsonObject = (text) => {
  try {
    const value = JSON.parse(text);

    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

const parseUsageMap = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;

export const parseClaudeResult = (output) => {
  const text = (output ?? '').trim();
  const lastLine = text.split('\n').at(LAST_INDEX) ?? '';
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
    modelUsage: parseUsageMap(json.modelUsage),
    permissionDenialList: Array.isArray(json.permission_denials) ? json.permission_denials : [],
  };
};

export const checkNeedsDevServer = (role, phase) =>
  (DEVSERVER_PHASE_MAP[role] ?? []).includes(phase);

export const parseUiFlag = (body) => {
  const match = [...(body ?? '').matchAll(UI_LINE_PATTERN)].at(LAST_INDEX);

  return match === undefined ? null : match.groups.flag.toLowerCase();
};

const checkIsUiReview = async ({ gh }, item) => {
  if (item?.statusCommentId === null || item?.statusCommentId === undefined) {
    return true;
  }

  const status = await gh.getComment(item.statusCommentId);

  // A status without a UI line falls back to taking the lock.

  return parseUiFlag(status.body) !== UI_FLAG.NO;
};

export const getPhaseModel = (roleConfig, phase) =>
  roleConfig.phaseModels?.[phase] ?? roleConfig.model;

export const buildNotifyCommand = ({ command, rootDir, title, message }) => {
  const resolvedCommand = isAbsolute(command) ? command : join(rootDir, command);
  const argList = ['--title', title, '--message', message];

  return SCRIPT_EXTENSION_PATTERN.test(command)
    ? { command: execPath, argList: [resolvedCommand, ...argList] }
    : { command: resolvedCommand, argList };
};

const createNotifier =
  ({ config, rootDir, runProcess }) =>
  async ({ title, message }) => {
    const { command, argList } = buildNotifyCommand({
      command: config.notify.command,
      rootDir,
      title,
      message,
    });
    const result = await runProcess({ command, argList, cwd: rootDir });

    if (result.exitCode !== EXIT_CODE.OK) {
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

/*
 * One process per role and instance. The new code of `replaceProcess` keeps the pid and with it the
 * lock: a lock with the own pid, taken before this code ran, is the one to take over.
 */
const createInstanceLocker =
  ({ mainRoot, agent }) =>
  async () => {
    const lockDir = getSharedLockDir(mainRoot);
    const name = `afk-${agent}`;

    try {
      const lock = await acquireLock({
        lockDir,
        name,
        purpose: `afk:loop ${agent}`,
        timeoutMs: NO_LOCK_WAIT_MS,
        isProcessAlive: (ownerPid) => ownerPid !== pid && checkIsProcessAlive(ownerPid),
      });

      // For a signal that ends the process at once. `execve` runs no exit handler.
      process.once('exit', lock.release);

      return lock;
    } catch (error) {
      if (!(error instanceof LockTimeoutError)) {
        throw error;
      }

      throw createRefusal(
        'already-running',
        `${agent} already runs as pid ${error.owner.pid}, since ${error.owner.acquiredAt}. If that pid is another program, delete ${join(lockDir, `${name}.lock`)}`,
      );
    }
  };

const readHeadSha = (cwd) =>
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();

// `null` for code outside the runner checkout: such a process is always replaced.
const readLoadedSha = ({ runnerPath }) =>
  existsSync(runnerPath) && realpathSync(runnerPath) === realpathSync(REPO_ROOT)
    ? readHeadSha(REPO_ROOT)
    : null;

// Taken out of the environment, so that no child process inherits it.
const takeLoopState = () => {
  const { [LOOP_STATE_ENV_NAME]: text } = processEnv;

  delete processEnv[LOOP_STATE_ENV_NAME];

  return parseJsonObject(text ?? '') ?? {};
};

// The working directory moves too: the loop outlives the worktree it was started from.
const replaceProcess =
  ({ runnerPath }) =>
  ({ argList, state }) => {
    process.chdir(runnerPath);
    process.execve(execPath, [execPath, ...argList], {
      ...processEnv,
      [LOOP_STATE_ENV_NAME]: JSON.stringify(state),
    });
  };

/*
 * The first signal ends the running tick, which is then logged with its cost, and the loop stops.
 * Without a running child, or on a second signal, the process ends at once.
 */
export const listenForStopSignal = ({
  target = process,
  stopChildren = stopRunningChildren,
} = {}) => {
  let received = null;

  for (const [signal, signalNumber] of Object.entries(SIGNAL_NUMBER_MAP)) {
    target.on(signal, () => {
      const isFirst = received === null;

      received = signal;

      if (!stopChildren() || !isFirst) {
        target.exit(SIGNAL_EXIT_CODE_BASE + signalNumber);
      }
    });
  }

  return () => received;
};

export const createRunnerDeps = ({ agent, dryRun }) => {
  const ctx = createContext({ dryRun });
  const mainRoot = resolveMainRoot();
  const paths = getRuntimePaths(mainRoot, agent);

  return {
    ctx,
    dryRun,
    paths,
    projectsDir: getProjectsDir(),
    loadedSha: readLoadedSha(paths),
    loopState: takeLoopState(),
    runProcess: runChildProcess,
    notify: createNotifier({
      config: ctx.config,
      rootDir: REPO_ROOT,
      runProcess: runChildProcess,
    }),
    acquireInstanceLock: createInstanceLocker({ mainRoot, agent }),
    acquireDevServerLock: createDevServerLocker({ mainRoot }),
    listenForStopSignal,
    updateCode: updateRunnerCode,
    replaceProcess: replaceProcess(paths),
    pause: (milliseconds) => wait(milliseconds),
    writeLine: (entry) => stdout.write(`${JSON.stringify(entry)}\n`),
  };
};

const FETCH_BASE_COMMAND = ['git', 'fetch', 'origin', BASE_BRANCH];

const prepareWorktree = async (deps, { worktree, hasWorktree }) => {
  const cwd = deps.paths.mainRoot;

  if (!hasWorktree) {
    await runStep(deps, FETCH_BASE_COMMAND, { cwd });
    await addWorktree(deps, { ...worktree, cwd });
  }

  await runStep(deps, INSTALL_COMMAND, { cwd: worktree.path, timeoutMs: INSTALL_TIMEOUT_MS });

  return { path: worktree.path, created: !hasWorktree, installed: true };
};

const planWorktree = (worktree, hasWorktree) => ({
  path: worktree.path,
  created: false,
  plannedCommandList: [
    ...(hasWorktree ? [] : [FETCH_BASE_COMMAND, buildAddWorktreeCommand(worktree)]),
    INSTALL_COMMAND,
  ],
});

export const ensureWorktree = async (deps) => {
  const { worktreePath } = deps.paths;
  const hasWorktree = existsSync(worktreePath);

  if (hasWorktree && existsSync(join(worktreePath, NODE_MODULES_DIR_NAME))) {
    return { path: worktreePath, created: false };
  }

  const worktree = { path: worktreePath, ref: BASE_REF };

  if (deps.dryRun) {
    return planWorktree(worktree, hasWorktree);
  }

  return prepareWorktree(deps, { worktree, hasWorktree });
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

  if (result.exitCode !== EXIT_CODE.OK) {
    return { removed: false, error: result.stderr.trim() };
  }

  const leftScratchList = await removeLostScratch(deps, {
    worktreePath: deps.paths.worktreePath,
    cwd: deps.paths.mainRoot,
  });

  return { removed: true, ...(leftScratchList.length > EMPTY_LENGTH ? { leftScratchList } : {}) };
};

const postStatus = (ctx, { number, role, agent, phase, round, conflict, body }) =>
  postComment(ctx, {
    number,
    marker: {
      role,
      agent,
      kind: STATUS_KIND,
      phase,
      ...(round > NO_ROUND ? { round } : {}),
      conflict,
    },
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
  const openPullList = await ctx.gh.listOpenPulls();
  const pullList = openPullList.filter(
    ({ head, base }) =>
      head.ref.startsWith(prefix) && head.repo?.full_name === base.repo?.full_name,
  );
  const [pull] = pullList;

  if (pullList.length === SINGLE_ITEM_COUNT) {
    return { pull };
  }

  return {
    openCount: pullList.length,
    problem:
      pullList.length === EMPTY_LENGTH
        ? `no open PR from a ${prefix}* branch`
        : `${pullList.length} open PRs from ${prefix}* branches`,
  };
};

export const findMergedStoryPull = async (ctx, number) => {
  const prefix = getStoryBranchPrefix(ctx.config, number);
  const closedPullList = await ctx.gh.listRecentClosedPulls();
  const [latestPull = null] = closedPullList
    .filter(
      (pull) =>
        pull.head.ref.startsWith(prefix) &&
        pull.head.repo?.full_name === pull.base.repo?.full_name &&
        typeof pull.merged_at === 'string',
    )
    .toSorted((left, right) => Date.parse(right.merged_at) - Date.parse(left.merged_at));

  return latestPull;
};

const checkItemHasLabel = (config, item, labelKey) =>
  (item.labelList ?? []).some(
    (labelName) => labelName.toLowerCase() === config.labels[labelKey].toLowerCase(),
  );

const checkIsConceptAgent = (config, agent) => assertAgentId(agent, config).role === CONCEPT_ROLE;

// A concept has no `story` label; its pull request merges only as a PRD (`findConceptProblem`).
export const checkMayAutoMerge = (config, { item, agent }) =>
  config.autoMerge === true &&
  (checkIsConceptAgent(config, agent) || checkItemHasLabel(config, item, AUTO_MERGE_LABEL_KEY));

const readPrdOrProblem = async (ctx, { pull, headSha }) => {
  try {
    return { prd: await readPullPrd(ctx, { number: pull.number, headSha }) };
  } catch (error) {
    if (!(error instanceof AfkError) || error.code !== INVALID_PRD_CODE) {
      throw error;
    }

    return { problem: error.message };
  }
};

/*
 * Without the label `PRD` the gates would treat the pull request as code, and code needs no
 * `approved` outside the risky paths. The files are read only when the gates pass: before that a
 * wrong format is a red CI, which the product manager fixes.
 */
const findConceptProblem = async (ctx, { agent, pull, gates }) => {
  if (!checkIsConceptAgent(ctx.config, agent)) {
    return null;
  }

  if (gates.type !== PULL_TYPE.PRD) {
    return `PR #${pull.number} has no label "${ctx.config.labels.prd}", so it cannot merge as a PRD`;
  }

  if (gates.result !== GATE_STATUS.PASS) {
    return null;
  }

  const { problem = null } = await readPrdOrProblem(ctx, { pull, headSha: gates.headSha });

  return problem;
};

// `null` for a story: only the pull request of a concept brings new issues.
const createStoriesOfConcept = async (deps, { agent, item, pull, headSha }) => {
  const { ctx } = deps;

  if (!checkIsConceptAgent(ctx.config, agent)) {
    return null;
  }

  const { prd, problem } = await readPrdOrProblem(ctx, { pull, headSha });

  return problem === undefined
    ? createPrdStories(ctx, { prd, pullNumber: pull.number })
    : {
        stop: await escalateToHuman(deps, {
          item: { ...item, held: true },
          agent,
          reason: `#${pull.number} is merged, but no stories were created: ${problem}`,
        }),
      };
};

const closeOpenIssue = async ({ gh }, number) => {
  const issue = await gh.getIssue(number);

  if (issue.state === OPEN_STATE) {
    await gh.closeIssue(number);
  }
};

const finishMergedStory = async (deps, { agent, item, pull, headSha, mergedBy }) => {
  const { ctx } = deps;
  const stories = await createStoriesOfConcept(deps, { agent, item, pull, headSha });

  if (stories?.stop !== undefined) {
    return stories.stop;
  }

  await closeOpenIssue(ctx, item.number);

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
      ...(stories === null ? {} : { storyList: stories.storyList }),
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

  const finished =
    openCount === EMPTY_LENGTH ? await finishIfMergedByHuman(deps, { agent, item }) : null;

  return {
    result: finished ?? {
      directive: { kind: DIRECTIVE.STOP, reason: `#${item.number}: ${problem}` },
    },
  };
};

const checkWaitsOnlyOn = (waitingOnList, waitingOn) =>
  waitingOnList?.length === SINGLE_ITEM_COUNT && waitingOnList.includes(waitingOn);

const countLastTicks = (logDir, { number, checkIsWait }) => {
  const entryList = readLogEntryList(logDir).filter((entry) => entry.item === number);
  const lastOtherIndex = entryList.findLastIndex(
    (entry) => !checkIsWait(entry.gates?.waitingOnList ?? []),
  );

  return entryList.length - NEXT_INDEX_OFFSET - lastOtherIndex;
};

const getPendingDirective = (deps, { item, pull, waitingOnList }) => {
  if (waitingOnList.includes(WAITING_ON.HUMAN)) {
    return { kind: DIRECTIVE.HUMAN, reason: `PR #${pull.number} waits on a human` };
  }

  const isStuckOnGithub =
    waitingOnList.includes(WAITING_ON.GITHUB) &&
    countLastTicks(deps.paths.logDir, {
      number: item.number,
      checkIsWait: (list) => list.includes(WAITING_ON.GITHUB),
    }) +
      COUNT_STEP >=
      MERGEABILITY_WAIT_LIMIT;

  return isStuckOnGithub
    ? {
        kind: DIRECTIVE.HUMAN,
        reason: `PR #${pull.number}: GitHub has not said for ${MERGEABILITY_WAIT_LIMIT} ticks or more whether it can be merged`,
      }
    : { kind: DIRECTIVE.WAIT, seconds: GATE_WAIT_SECONDS };
};

/*
 * CI was green with an older `main`. It runs again on the same head, so the verdict and `approved`
 * stay valid. When a restart shows no new run, another one would not help, so a human looks at it.
 */
const restartChecks = async (deps, { item, pull }) => {
  const restartCount = countLastTicks(deps.paths.logDir, {
    number: item.number,
    checkIsWait: (list) => checkWaitsOnlyOn(list, WAITING_ON.MAIN),
  });

  if (restartCount >= CHECK_RESTART_LIMIT) {
    return {
      kind: DIRECTIVE.HUMAN,
      reason: `PR #${pull.number}: CI did not start again with the new ${BASE_BRANCH} after ${CHECK_RESTART_LIMIT} tries`,
    };
  }

  await deps.ctx.gh.restartPullChecks(pull.number);

  return { kind: DIRECTIVE.WAIT, seconds: GATE_WAIT_SECONDS };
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

  return conflictStatusList.length + COUNT_STEP;
};

/*
 * A conflict comes from what others merged, so it spends no fix round of the story. It has its own
 * counter with the same limit, or a story could merge `main` for ever.
 */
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
    round: item.round ?? NO_ROUND,
    conflict,
    body: `#${pull.number} has a merge conflict with \`${BASE_BRANCH}\` at ${gates.headSha}. Next phase: fix, conflict round ${conflict} of ${limit}: merge \`${BASE_REF}\` into the branch. It does not count as a fix round.`,
  });

  return { directive: { kind: DIRECTIVE.CONTINUE }, gates };
};

const startFixRound = async (deps, { role, agent, item, pull, gates }) => {
  const { ctx } = deps;
  const nextRound = (item.round ?? NO_ROUND) + COUNT_STEP;
  const limit = ctx.config.retries.fixRounds;
  const conflictNote = gates.failedList.includes(MERGEABLE_GATE)
    ? ` The branch has a merge conflict with \`${BASE_BRANCH}\`: merge \`${BASE_REF}\` into it first.`
    : '';

  if (nextRound > limit) {
    const escalation = await escalateToHuman(deps, {
      item,
      agent,
      reason: `gates still fail after ${limit} fix rounds`,
    });

    return { ...escalation, gates };
  }

  await postStatus(ctx, {
    number: item.number,
    role,
    agent,
    phase: PHASE.FIX,
    round: nextRound,
    body: `Gates fail on #${pull.number} (${gates.failedList.join(', ')}). Next phase: fix, round ${nextRound} of ${limit}.${conflictNote}`,
  });

  return { directive: { kind: DIRECTIVE.CONTINUE }, gates };
};

const handlePassedGates = async (deps, { role, agent, item, pull, summary }) => {
  const mayAutoMerge = checkMayAutoMerge(deps.ctx.config, { item, agent });

  if (item.phase !== PHASE.MERGE) {
    await postStatus(deps.ctx, {
      number: item.number,
      role,
      agent,
      phase: PHASE.MERGE,
      round: item.round ?? NO_ROUND,
      body: mayAutoMerge
        ? `Gates pass on #${pull.number} at ${summary.headSha}. Next phase: merge.`
        : `Gates pass on #${pull.number} at ${summary.headSha}. Auto-merge is off for this item: the PR waits for a human to merge it; the runner then closes the story, unblocks its dependents and releases the claim.`,
    });
  }

  return mayAutoMerge
    ? { directive: { kind: DIRECTIVE.CONTINUE }, gates: summary }
    : {
        directive: {
          kind: DIRECTIVE.HUMAN,
          reason: `PR #${pull.number} passed every gate at ${summary.headSha.slice(FIRST_INDEX, SHORT_SHA_LENGTH)} and is ready for a human merge`,
        },
        gates: { ...summary, readyForHumanMerge: true },
      };
};

const handleFailedGates = async (deps, { role, agent, item, pull, gates, fatalGate }) => {
  if (fatalGate !== undefined) {
    return {
      directive: {
        kind: DIRECTIVE.STOP,
        reason: `PR #${pull.number}: the ${fatalGate.gate} gate failed`,
      },
      gates,
    };
  }

  const isOnlyConflict =
    gates.failedList.includes(MERGEABLE_GATE) && gates.failedList.length === SINGLE_ITEM_COUNT;

  return isOnlyConflict
    ? startConflictRound(deps, { role, agent, item, pull, gates })
    : startFixRound(deps, { role, agent, item, pull, gates });
};

const handleUnmetGates = async (deps, { role, agent, item, pull, gates, summary }) => {
  const { waitingOnList } = gates;
  const failedList = gates.gateList.filter((gate) => gate.status === GATE_STATUS.FAIL);
  const fatalGate = failedList.find((gate) => FATAL_GATE_SET.has(gate.gate));
  const holdLabelList = listStoryHoldLabelList(gates);

  // The human took the story out of the agent's hands, so a failed gate starts no fix either.
  if (holdLabelList.length > EMPTY_LENGTH && fatalGate === undefined) {
    return {
      directive: {
        kind: DIRECTIVE.HUMAN,
        reason: `#${item.number} carries "${holdLabelList.join('", "')}": it stays as it is until the label is removed`,
      },
      gates: { ...summary, waitingOnList },
    };
  }

  if (gates.result === GATE_STATUS.PENDING) {
    return {
      directive: checkWaitsOnlyOn(waitingOnList, WAITING_ON.MAIN)
        ? await restartChecks(deps, { item, pull })
        : getPendingDirective(deps, { item, pull, waitingOnList }),
      gates: { ...summary, waitingOnList },
    };
  }

  return handleFailedGates(deps, {
    role,
    agent,
    item,
    pull,
    fatalGate,
    gates: { ...summary, failedList: failedList.map(({ gate }) => gate) },
  });
};

const stopConcept = async (deps, { item, agent, reason, gates }) => ({
  ...(await escalateToHuman(deps, { item: { ...item, held: true }, agent, reason })),
  gates,
});

const readStoryGates = async (deps, { role, agent, item }) => {
  const { pull, result } = await resolveStoryPull(deps, { agent, item });

  if (result !== undefined) {
    return result;
  }

  const gates = await evaluateGates(deps.ctx, { number: pull.number });
  const summary = { pr: pull.number, headSha: gates.headSha, result: gates.result };
  const conceptProblem = await findConceptProblem(deps.ctx, { agent, pull, gates });

  if (conceptProblem !== null) {
    return stopConcept(deps, { item, agent, reason: conceptProblem, gates: summary });
  }

  return gates.result === GATE_STATUS.PASS
    ? handlePassedGates(deps, { role, agent, item, pull, summary })
    : handleUnmetGates(deps, { role, agent, item, pull, gates, summary });
};

const runGatePhase = async (deps, { role, agent, item }) => {
  const heartbeat = await refreshHeartbeatIfDue(deps, { item, agent });

  return heartbeat.ok
    ? readStoryGates(deps, { role, agent, item })
    : {
        directive: {
          kind: DIRECTIVE.STOP,
          reason: `#${item.number}: heartbeat ${heartbeat.reason}`,
        },
      };
};

/*
 * T-131: a story that comes back from a human and resumes at the gates needs no model: the
 * runner claims it and reads the gates in the same tick. A stale claim and an answer to
 * `needs input` stay with the role.
 */
const resumeAtGate = async (deps, { role, agent, item }) => {
  if (item.resume?.phase !== PHASE.GATE || item.takeover !== undefined || item.inputAnswered) {
    return null;
  }

  const { ctx } = deps;
  const claim = await claimItem(ctx, { number: item.number, agent });

  if (!claim.ok) {
    return { directive: { kind: DIRECTIVE.CONTINUE } };
  }

  await postStatus(ctx, {
    number: item.number,
    role,
    agent,
    phase: PHASE.GATE,
    round: NO_ROUND,
    body: `Resumed at the gates, with fresh fix rounds. The last phase was ${item.resume.lastPhase ?? PHASE.GATE}.`,
  });

  return readStoryGates(deps, {
    role,
    agent,
    item: { ...item, phase: PHASE.GATE, claimCommentId: claim.claimCommentId },
  });
};

const returnToGatePhase = async (deps, { role, agent, item, summary }) => {
  await postStatus(deps.ctx, {
    number: item.number,
    role,
    agent,
    phase: PHASE.GATE,
    round: item.round ?? NO_ROUND,
    body: `Gates on #${summary.pr} are ${summary.result} at ${summary.headSha}; back to the gate phase.`,
  });

  return { directive: { kind: DIRECTIVE.CONTINUE }, gates: summary };
};

const mergeIfGatesPass = async (deps, { role, agent, item, pull }) => {
  const { ctx } = deps;
  const gates = await evaluateGates(ctx, { number: pull.number });
  const summary = { pr: pull.number, headSha: gates.headSha, result: gates.result };
  const conceptProblem = await findConceptProblem(ctx, { agent, pull, gates });

  if (conceptProblem !== null) {
    return stopConcept(deps, { item, agent, reason: conceptProblem, gates: summary });
  }

  if (gates.result !== GATE_STATUS.PASS) {
    return returnToGatePhase(deps, { role, agent, item, summary });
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

const runMergePhase = async (deps, { role, agent, item }) => {
  const { pull, result } = await resolveStoryPull(deps, { agent, item });

  return result ?? mergeIfGatesPass(deps, { role, agent, item, pull });
};

const buildBrokenResult = (reason, fieldMap = {}) => ({
  directive: null,
  broken: reason,
  ...fieldMap,
});

// `null` when the tick has to wait for the lock.
const tryAcquireDevServerLock = async (deps, purpose) => {
  try {
    return await deps.acquireDevServerLock({ purpose });
  } catch (error) {
    if (error instanceof LockTimeoutError) {
      return null;
    }

    throw error;
  }
};

const checkIsKilled = ({ exitCode, signal, timedOut }) =>
  timedOut || (signal ?? null) !== null || exitCode > SIGNAL_EXIT_CODE_BASE;

/*
 * T-94: a tick that ran but reported no cost (a hang, output that is not JSON, a result
 * without total_cost_usd) is charged at its tick budget, the most it may cost, and flagged;
 * counting it as 0 would let the story and daily caps miss it. A start-up failure (non-zero
 * exit, no output, no timeout, no signal) did no model work: flagged, but charged 0, so an
 * expired login cannot push a story over its cap before the broken-tick stop.
 */
const getTickCost = ({ parsed, processResult, tickBudgetUsd }) => {
  if (typeof parsed?.costUsd === 'number') {
    return { costUsd: parsed.costUsd };
  }

  const isStartupFailure =
    processResult.exitCode !== EXIT_CODE.OK &&
    !checkIsKilled(processResult) &&
    (processResult.stdout ?? '').trim() === '';

  return { costUsd: isStartupFailure ? NO_COST_USD : tickBudgetUsd, costUnknown: true };
};

const readModelTickResult = ({ processResult, model, tickBudgetUsd }) => {
  const parsed = parseClaudeResult(processResult.stdout);
  const fieldMap = {
    model,
    ...getTickCost({ parsed, processResult, tickBudgetUsd }),
    durationMs: parsed?.durationMs ?? null,
    exitCode: processResult.exitCode,
    subtype: parsed?.subtype ?? null,
    sessionId: parsed?.sessionId ?? null,
    resultUsage: {
      modelUsage: parsed?.modelUsage ?? null,
      permissionDenialList: parsed?.permissionDenialList ?? [],
    },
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

const runModel = async (deps, { argList, item, lock }) => {
  try {
    return await deps.runProcess({
      command: 'claude',
      argList,
      cwd: deps.paths.worktreePath,
      env: buildClaudeEnv(processEnv, { item }),
      timeoutMs: TICK_TIMEOUT_MS,
    });
  } finally {
    lock?.release();
  }
};

// Only a dry run comes here without a worktree: it plans with the file of the main checkout.
const checkHasMcpConfig = ({ worktreePath, mainRoot }) =>
  existsSync(join(existsSync(worktreePath) ? worktreePath : mainRoot, MCP_CONFIG_FILE_NAME));

const runModelTick = async (deps, { role, agent, item, phase }) => {
  const { tickBudgetUsd, ...roleConfig } = deps.ctx.config.roles[role];
  const model = getPhaseModel(roleConfig, phase);
  const argList = buildClaudeArgList({
    role,
    agent,
    model,
    budgetUsd: tickBudgetUsd,
    hasMcpConfig: checkHasMcpConfig(deps.paths),
  });
  const itemNumber = item?.number ?? null;
  const devServerLock = checkNeedsDevServer(role, phase) && (await checkIsUiReview(deps.ctx, item));

  if (deps.dryRun) {
    const command = ['claude', ...argList];

    return {
      directive: null,
      plan: {
        model,
        command,
        env: buildTickEnvMap(itemNumber),
        cwd: deps.paths.worktreePath,
        devServerLock,
      },
    };
  }

  const lock = devServerLock
    ? await tryAcquireDevServerLock(
        deps,
        ['afk', agent, phase, 'visual QA'].filter((part) => part !== NO_PHASE).join(' '),
      )
    : undefined;

  return lock === null
    ? { directive: { kind: DIRECTIVE.WAIT, seconds: LOCK_WAIT_SECONDS }, model }
    : readModelTickResult({
        processResult: await runModel(deps, { argList, item: itemNumber, lock }),
        model,
        tickBudgetUsd,
      });
};

const NO_CRITERIA_REASON = 'the story has no list under "## Acceptance criteria"';

/*
 * Checked before the first paid tick: the code reviewer gives no verdict on a story without
 * criteria, so its work could never merge.
 */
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

/*
 * T-130: the owner who removes `needs human` after a cap stop gives the story the cap once more,
 * so the sum starts at the last cap stop. While the label is there nobody has decided that.
 */
const rejectStoryOverBudget = async (deps, { agent, item }) => {
  const { config } = deps.ctx;
  const { storyUsd } = config.budgets;
  const itemCost = sumItemCost(readLogEntryList(deps.paths.logDir), item.number, {
    startsAtCapStop: !checkItemHasLabel(config, item, 'needsHuman'),
  });

  if (itemCost < storyUsd) {
    return null;
  }

  const escalation = await escalateToHuman(deps, {
    item,
    agent,
    reason: `logged cost ${itemCost.toFixed(USD_FRACTION_DIGITS)} USD reached budgets.storyUsd ${storyUsd}; removing "${config.labels.needsHuman}" allows ${storyUsd} USD more`,
  });

  return { ...escalation, storyCapReached: true };
};

// The phases of a held item that need no model; `null` for every other item.
const runHeldItem = async (deps, { role, agent, item, phase }) => {
  if (!item?.held) {
    return null;
  }

  if (item.closed) {
    return runClosedItem(deps, { agent, item });
  }

  if (phase === PHASE.MERGE && checkMayAutoMerge(deps.ctx.config, { item, agent })) {
    return runMergePhase(deps, { role, agent, item });
  }

  return phase === PHASE.GATE || phase === PHASE.MERGE
    ? runGatePhase(deps, { role, agent, item })
    : null;
};

// The gates cost nothing, so a story over its cap may still resume at them.
const runItemChecks = async (deps, { role, agent, item }) =>
  item === null
    ? null
    : ((await rejectStoryWithoutCriteria(deps, { role, agent, item })) ??
      (await resumeAtGate(deps, { role, agent, item })) ??
      (await rejectStoryOverBudget(deps, { agent, item })));

export const runTick = async (deps, { role, agent }) => {
  const worktree = await ensureWorktree(deps);
  const queue = await getQueue(deps.ctx, { role, agent });
  const { item } = queue;
  const base = { worktree, queue };

  if (item === null && (queue.backpressure === undefined || queue.backpressure.mustWait)) {
    return { ...base, item: null, phase: null, directive: { kind: DIRECTIVE.IDLE } };
  }

  const phase = item?.phase ?? null;
  const tick =
    (await runHeldItem(deps, { role, agent, item, phase })) ??
    (await runItemChecks(deps, { role, agent, item })) ??
    (await runModelTick(deps, { role, agent, item, phase }));

  return { ...base, item: item?.number ?? null, phase, ...tick };
};

const notifySafely = async (deps, message) => {
  try {
    await deps.notify({ title: NOTIFY_TITLE, message });
  } catch (error) {
    writeError(`afk-loop: notify failed: ${error.message}\n`);
  }
};

const checkWaitsOnlyOnGithub = ({ directive, gates }) =>
  directive?.kind === DIRECTIVE.WAIT && checkWaitsOnlyOn(gates?.waitingOnList, WAITING_ON.GITHUB);

const pauseUnlessStopped = async (deps, milliseconds) => {
  let remainingMs = milliseconds;

  while (remainingMs > NO_PAUSE_MS && !existsSync(deps.paths.stopPath)) {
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
  costUsd: tick.costUsd ?? NO_COST_USD,
  ...(tick.costUnknown === true ? { costUnknown: true } : {}),
  durationMs: tick.durationMs ?? durationMs,
  directive: tick.directive === null ? null : formatDirective(tick.directive),
  ...(tick.storyCapReached === true ? { storyCapReached: true } : {}),
  ...(tick.broken === undefined ? {} : { broken: tick.broken }),
  ...(tick.exitCode === undefined ? {} : { exitCode: tick.exitCode }),
  ...(tick.subtype === undefined || tick.subtype === null ? {} : { subtype: tick.subtype }),
  ...(tick.sessionId === undefined || tick.sessionId === null ? {} : { sessionId: tick.sessionId }),
  ...(tick.stderrTail === undefined ? {} : { stderrTail: tick.stderrTail }),
  ...(tick.gates === undefined ? {} : { gates: tick.gates }),
  ...(tick.merge === undefined ? {} : { merge: tick.merge }),
});

const createLoopRun = ({ role, instance, once, state = {}, getStopSignal = () => null }) => ({
  role,
  instance,
  once,
  agent: `${role}-${instance}`,
  getStopSignal,
  // Survives the replacement of the process, so it has to stay plain JSON.
  state: {
    tickCount: 0,
    brokenCount: NO_BROKEN_TICKS,
    backoffStep: FIRST_INDEX,
    lastNotice: null,
    hasUpdateNotice: false,
    ...state,
  },
});

const finishLoop = ({ role, agent, state }, { reason, exitCode, ...fieldMap }) => ({
  output: {
    ok: exitCode === EXIT_CODE.OK,
    role,
    agent,
    reason,
    tickCount: state.tickCount,
    ...fieldMap,
  },
  exitCode,
});

// The statistics never break a tick.
const recordTickSafely = (deps, { entry, resultUsage }) => {
  const { statsDir, worktreePath } = deps.paths;

  try {
    recordTick(
      { statsDir, projectsDir: deps.projectsDir, worktreePath, now: deps.ctx.now() },
      { entry, resultUsage },
    );
  } catch (error) {
    writeError(`afk: the usage of the tick is not stored: ${error.message}\n`);
  }
};

const logTick = (deps, { role, instance, agent }, { at, tick, durationMs }) => {
  const entry = toLogEntry({ at, role, instance, agent, tick, durationMs });

  appendLogEntry(deps.paths.logDir, agent, entry);
  deps.writeLine(entry);
  recordTickSafely(deps, { entry, resultUsage: tick.resultUsage });

  return entry;
};

const stopAtDailyCap = async (deps, run, { dailyCost, dailyUsd }) => {
  const reason = `today's cost ${dailyCost.toFixed(USD_FRACTION_DIGITS)} USD reached budgets.dailyUsd ${dailyUsd}`;

  logTick(deps, run, {
    at: deps.ctx.now(),
    tick: { directive: { kind: DIRECTIVE.STOP, reason } },
    durationMs: 0,
  });
  await notifySafely(deps, `${run.agent} stopped: ${reason}`);

  return finishLoop(run, {
    reason: STOP_REASON.DAILY_CAP,
    exitCode: EXIT_CODE.REFUSED,
    dailyCostUsd: dailyCost,
  });
};

const stopBeforeUpdate = (deps, run) => {
  const signal = run.getStopSignal();

  if (signal !== null) {
    return finishLoop(run, {
      reason: STOP_REASON.SIGNAL,
      exitCode: SIGNAL_EXIT_CODE_BASE + SIGNAL_NUMBER_MAP[signal],
      signal,
    });
  }

  return existsSync(deps.paths.stopPath)
    ? finishLoop(run, { reason: STOP_REASON.KILL_SWITCH, exitCode: EXIT_CODE.OK })
    : null;
};

const stopBeforeTick = async (deps, run) => {
  const { ctx, paths } = deps;
  const { dailyUsd } = ctx.config.budgets;
  const dailyCost = sumDailyCost(readLogEntryList(paths.logDir), ctx.now());

  return dailyCost >= dailyUsd ? stopAtDailyCap(deps, run, { dailyCost, dailyUsd }) : null;
};

const runTickSafely = async (deps, { role, agent }) => {
  try {
    return await runTick(deps, { role, agent });
  } catch (error) {
    return buildBrokenResult(`crash: ${error.message}`);
  }
};

const runLoggedTick = async (deps, run) => {
  const { now } = deps.ctx;
  const startedAt = now();
  const tick = await runTickSafely(deps, run);
  const durationMs = now().getTime() - startedAt.getTime();

  run.state.tickCount += COUNT_STEP;

  return { tick, entry: logTick(deps, run, { at: startedAt, tick, durationMs }) };
};

const stopAfterBrokenTicks = async (deps, run, { tick, entry }) => {
  const { agent, state } = run;

  state.brokenCount = tick.broken === undefined ? NO_BROKEN_TICKS : state.brokenCount + COUNT_STEP;

  if (state.brokenCount < BROKEN_TICK_LIMIT) {
    return null;
  }

  await notifySafely(
    deps,
    `${agent} stopped: ${BROKEN_TICK_LIMIT} broken ticks in a row (${tick.broken})`,
  );

  return finishLoop(run, {
    reason: STOP_REASON.BROKEN_TICKS,
    exitCode: EXIT_CODE.FAILURE,
    lastTick: entry,
  });
};

const stopOnDirective = async (deps, run, { directive, entry }) => {
  if (directive.kind !== DIRECTIVE.STOP) {
    return null;
  }

  await notifySafely(deps, `${run.agent} stopped: ${directive.reason}`);

  return finishLoop(run, {
    reason: STOP_REASON.STOP_DIRECTIVE,
    exitCode: EXIT_CODE.REFUSED,
    lastTick: entry,
  });
};

const notifyHumanOnce = async (deps, { agent, state }, { tick, directive }) => {
  if (directive.kind === DIRECTIVE.HUMAN) {
    if (directive.reason !== state.lastNotice) {
      await notifySafely(deps, `${agent} needs a human: ${directive.reason}`);
    }

    state.lastNotice = directive.reason;
  } else if (!checkWaitsOnlyOnGithub(tick)) {
    state.lastNotice = null;
  }
};

const stopAfterTick = async (deps, run, { tick, entry, directive }) => {
  const stopped =
    (await stopAfterBrokenTicks(deps, run, { tick, entry })) ??
    (await stopOnDirective(deps, run, { directive, entry }));

  if (stopped !== null) {
    return stopped;
  }

  await notifyHumanOnce(deps, run, { tick, directive });

  return run.once
    ? finishLoop(run, {
        reason: STOP_REASON.ONCE,
        exitCode: tick.broken === undefined ? EXIT_CODE.OK : EXIT_CODE.FAILURE,
        lastTick: entry,
      })
    : null;
};

const checkIsIdleWithoutModel = ({ directive, model }) =>
  directive?.kind === DIRECTIVE.IDLE && (model ?? null) === null;

const getIdleMinutes = ({ config }, { role, tick }) =>
  checkIsIdleWithoutModel(tick) ? (config.roles[role].idleMinutes ?? null) : null;

const pauseForBackoff = async (deps, { state }) => {
  const backoffList = deps.ctx.config.backoffMinutes;
  // The step may come from a process that had a longer list.
  const backoffStep = Math.min(state.backoffStep, backoffList.length - NEXT_INDEX_OFFSET);

  await pauseUnlessStopped(deps, backoffList[backoffStep] * MS_PER_MINUTE);
  state.backoffStep = backoffStep + NEXT_INDEX_OFFSET;
};

// `null` when the pause is the next step of the backoff.
const getFixedPauseMs = ({ config }, { role }, { tick, directive }) => {
  if (directive.kind === DIRECTIVE.CONTINUE) {
    return NO_PAUSE_MS;
  }

  if (directive.kind === DIRECTIVE.WAIT) {
    return directive.seconds * MS_PER_SECOND;
  }

  // Such a tick costs nothing, and the human has just done what the pull request waits for.
  if (directive.kind === DIRECTIVE.HUMAN && tick.gates !== undefined) {
    return GATE_WAIT_SECONDS * MS_PER_SECOND;
  }

  const idleMinutes = getIdleMinutes({ config }, { role, tick });

  return idleMinutes === null ? null : idleMinutes * MS_PER_MINUTE;
};

const pauseAfterTick = async (deps, run, { tick, directive }) => {
  if (run.getStopSignal() !== null) {
    return;
  }

  const fixedPauseMs = getFixedPauseMs(deps.ctx, run, { tick, directive });

  if (fixedPauseMs === null) {
    await pauseForBackoff(deps, run);
  } else {
    run.state.backoffStep = FIRST_INDEX;
    await pauseUnlessStopped(deps, fixedPauseMs);
  }
};

const runLoopTick = async (deps, run) => {
  const { tick, entry } = await runLoggedTick(deps, run);
  const directive = tick.directive ?? { kind: DIRECTIVE.IDLE };
  const stopped = await stopAfterTick(deps, run, { tick, entry, directive });

  if (stopped === null) {
    await pauseAfterTick(deps, run, { tick, directive });
  }

  return stopped;
};

const getUpdateProblem = async (deps, run) => {
  try {
    await deps.updateCode(deps, run);

    return null;
  } catch (error) {
    return error.message;
  }
};

const notifyFailedUpdateOnce = async (deps, { agent, state }, problem) => {
  if (!state.hasUpdateNotice) {
    state.hasUpdateNotice = true;
    await notifySafely(deps, `${agent} runs no tick, its update to ${BASE_REF} fails: ${problem}`);
  }
};

// No tick on old code. The loop goes on trying, because the usual cause is the network.
const handleFailedUpdate = async (deps, run, problem) => {
  const tick = buildBrokenResult(`update: ${problem}`);
  const entry = logTick(deps, run, { at: deps.ctx.now(), tick, durationMs: 0 });

  if (run.getStopSignal() !== null) {
    return null;
  }

  await notifyFailedUpdateOnce(deps, run, problem);

  if (run.once) {
    return finishLoop(run, {
      reason: STOP_REASON.UPDATE_FAILED,
      exitCode: EXIT_CODE.FAILURE,
      lastTick: entry,
    });
  }

  await pauseAfterTick(deps, run, { tick, directive: { kind: DIRECTIVE.IDLE } });

  return null;
};

const runLoopStep = async (deps, run) => {
  const problem = await getUpdateProblem(deps, run);

  if (problem !== null) {
    return handleFailedUpdate(deps, run, problem);
  }

  run.state.hasUpdateNotice = false;

  if (run.getStopSignal() !== null) {
    return null;
  }

  return (await stopBeforeTick(deps, run)) ?? (await runLoopTick(deps, run));
};

export const runLoop = async (deps, options) => {
  const run = createLoopRun(options);

  for (;;) {
    const finished = stopBeforeUpdate(deps, run) ?? (await runLoopStep(deps, run));

    if (finished !== null) {
      return finished;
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

const USAGE = 'usage: afk-loop.mjs <role> [--instance <n>] [--once] [--dry-run | --check]';

const parseCommand = (argList) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      instance: { type: 'string', default: '1' },
      once: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
    },
  });
  const [role] = positionals;

  if (role === undefined) {
    throw createUsageError(USAGE);
  }

  return {
    role,
    instance: parseItemNumber(values.instance, 'instance'),
    once: values.once,
    dryRun: values['dry-run'],
    check: values.check,
  };
};

const assertRunnableRole = ({ role, agent, config }) => {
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
};

const runLockedLoop = async (deps, options) => {
  const lock = await deps.acquireInstanceLock();

  try {
    return await runLoop(deps, {
      ...options,
      state: deps.loopState,
      getStopSignal: deps.listenForStopSignal(),
    });
  } finally {
    lock.release();
  }
};

export const main = async (argList, createDeps = createRunnerDeps) => {
  const { role, instance, once, dryRun, check } = parseCommand(argList);
  const agent = `${role}-${instance}`;
  const deps = createDeps({ agent, dryRun });

  assertRunnableRole({ role, agent, config: deps.ctx.config });

  if (check) {
    return { output: { ok: true, role, agent } };
  }

  return dryRun
    ? { output: await planTick(deps, { role, instance }) }
    : runLockedLoop(deps, { role, instance, once });
};

if (import.meta.main) {
  await runCli(main);
}

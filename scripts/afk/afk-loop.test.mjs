import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LockTimeoutError } from '../ops/machine-lock.mjs';
import {
  BROKEN_TICK_LIMIT,
  CHECK_RESTART_LIMIT,
  buildClaudeArgList,
  buildClaudeEnv,
  buildNotifyCommand,
  GATE_WAIT_SECONDS,
  getRuntimePaths,
  parseUiFlag,
  LOCK_WAIT_SECONDS,
  main,
  MERGEABILITY_WAIT_LIMIT,
  parseClaudeResult,
  runLoop,
  STOP_POLL_MS,
  STOP_REASON,
} from './afk-loop.mjs';
import { runChildProcess } from './child-process.mjs';
import { EXIT_CODE, runMain } from './cli.mjs';
import { GhError } from './gh.mjs';
import { parseMarker } from './markers.mjs';
import { buildRequirements } from './requirements.mjs';
import { appendLogEntry, readLogEntryList } from './run-log.mjs';
import {
  createTestConfig,
  createTestContext,
  OTHER_PROJECT,
  OUTSIDER_LOGIN,
  STORY_BODY,
  stubStaleBlockedList,
  withMarker,
} from './testing/fixtures.mjs';
import {
  createPrdFileMap,
  failSecondIssue,
  listPrdFileNames,
  seedPrdFiles,
} from './testing/prd-fixtures.mjs';
import { readRecordList } from './usage-store.mjs';

const MS_PER_MINUTE = 60_000;
const CODE_REVIEWER_IDLE_MINUTES = 3;
const HEAD_SHA = 'e'.repeat(40);
const NEXT_SHA = 'f'.repeat(40);
const RISKY_FILE = 'scripts/afk/queue.mjs';
const STORY_LABEL_LIST = ['story', 'ready'];
const TEAM_LEAD_MODEL = 'claude-sonnet-5-6';
const IMPLEMENT_MODEL = 'claude-opus-5-6';
const REVIEW_MODEL = 'claude-opus-5-6';
const MCP_CONFIG = '.mcp.json';

const BODY_WITHOUT_CRITERIA = '## Behaviour\n\n1. The amount is never guarded.';

const WAITS_ON_HUMAN = /^AFK-NEXT: human PR #\d+ waits on a human$/;
const HOLDS_STORY =
  /^AFK-NEXT: human #\d+ carries "needs human": it stays as it is until the label is removed$/;
const IS_HELD_DIRECTIVE = expect.stringMatching(HOLDS_STORY);
const HUMAN_PAUSE_MS = GATE_WAIT_SECONDS * 1000;
const WAITS = new RegExp(`^AFK-NEXT: wait ${GATE_WAIT_SECONDS}$`);
const RAN_FIX = /^AFK-NEXT: idle$/;

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createClaudeOutput = ({ result = 'AFK-NEXT: idle', costUsd = 1.25, fieldMap = {} } = {}) =>
  JSON.stringify({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result,
    total_cost_usd: costUsd,
    duration_ms: 4200,
    num_turns: 3,
    session_id: 'session-1',
    ...fieldMap,
  });

const isWorktreeCall = ({ command, argList }, action) =>
  command === 'git' && argList[0] === 'worktree' && argList[1] === action;

const updateWorktree = (call) => {
  if (isWorktreeCall(call, 'add')) {
    mkdirSync(call.argList[3], { recursive: true });
  }

  if (isWorktreeCall(call, 'remove')) {
    rmSync(call.argList[2], { recursive: true, force: true });
  }
};

const runInstall = (call, installFailureList) => {
  const failure = installFailureList.shift();

  if (failure !== undefined) {
    return failure;
  }

  mkdirSync(join(call.cwd, 'node_modules'), { recursive: true });

  return { exitCode: 0, stdout: '', stderr: '' };
};

const runClaude = (claudeList) => {
  const next = claudeList.shift() ?? { stdout: createClaudeOutput() };

  if (next instanceof Error) {
    throw next;
  }

  return { exitCode: 0, stderr: '', timedOut: false, ...next };
};

const createRunProcess = ({ processCallList, claudeList, installFailureList }) =>
  vi.fn(async (call) => {
    processCallList.push(call);
    updateWorktree(call);

    if (call.command === 'pnpm') {
      return runInstall(call, installFailureList);
    }

    if (call.command === 'claude') {
      return runClaude(claudeList);
    }

    return { exitCode: 0, stdout: '', stderr: '' };
  });

const createPause = ({ root, stopPath, pauseByTickList, stopAfterPauseMs }) => {
  let pausedMs = 0;

  return vi.fn(async (milliseconds) => {
    pausedMs += milliseconds;
    pauseByTickList[pauseByTickList.length - 1] += milliseconds;

    if (pausedMs >= stopAfterPauseMs) {
      mkdirSync(join(root, '.afk'), { recursive: true });
      writeFileSync(stopPath, '');
    }
  });
};

const createHarness = ({
  role = 'team-lead',
  instance = 1,
  config = createTestConfig(),
  claudeList = [],
  stopAfterPauseMs = Infinity,
  dryRun = false,
  installFailureList = [],
} = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-loop-'));
  const agent = `${role}-${instance}`;
  const ctx = createTestContext({ config });
  const paths = getRuntimePaths(root, agent);
  const processCallList = [];
  const pauseByTickList = [];
  const lockEventList = [];

  rootList.push(root);

  const deps = {
    ctx: dryRun ? { ...ctx, gh: ctx.gh.asDryRun() } : ctx,
    dryRun,
    paths,
    projectsDir: join(root, 'projects'),
    runProcess: createRunProcess({ processCallList, claudeList, installFailureList }),
    notify: vi.fn(async () => {}),
    acquireInstanceLock: async () => ({ release: () => {} }),
    listenForStopSignal: () => () => null,
    updateCode: vi.fn(async () => {}),
    acquireDevServerLock: vi.fn(async ({ purpose }) => {
      lockEventList.push(`acquire ${purpose}`);

      return { release: () => lockEventList.push('release') };
    }),
    pause: createPause({ root, stopPath: paths.stopPath, pauseByTickList, stopAfterPauseMs }),
    writeLine: vi.fn(() => pauseByTickList.push(0)),
  };

  return {
    root,
    agent,
    ctx,
    deps,
    paths,
    processCallList,
    pauseByTickList,
    lockEventList,
    claudeCallList: () => processCallList.filter((call) => call.command === 'claude'),
    gitCallList: () => processCallList.filter((call) => call.command === 'git'),
    installCallList: () => processCallList.filter((call) => call.command === 'pnpm'),
    run: (options = {}) => runLoop(deps, { role, instance, ...options }),
    logList: () => readLogEntryList(paths.logDir),
  };
};

const createDepsFor = (harness) => () => harness.deps;

const createBrokenTick = () => ({ stdout: createClaudeOutput({ result: 'no directive' }) });

const seedStory = (ctx, fieldMap = {}) => {
  const number = ctx.gh.seedIssue({
    labelList: STORY_LABEL_LIST,
    body: STORY_BODY,
    ...fieldMap,
  });

  ctx.clock.advanceMinutes(1);

  return number;
};

const seedClaim = (ctx, { number, role = 'team-lead', agent = `${role}-1` }) => {
  ctx.gh.seedComment({
    number,
    body: withMarker({ role, agent, kind: 'claim', at: ctx.clock.now().toISOString() }),
  });
  ctx.gh.seedLabel({ number, labelName: 'in progress' });
};

const seedHeldStory = (ctx, { agent = 'team-lead-1', phase, round, statusText } = {}) => {
  const number = seedStory(ctx);

  seedClaim(ctx, { number, agent });
  ctx.gh.seedComment({
    number,
    body: withMarker(
      {
        role: 'team-lead',
        agent,
        kind: 'status',
        phase,
        ...(round === undefined ? {} : { round }),
      },
      statusText,
    ),
  });
  ctx.clock.advanceMinutes(1);

  return number;
};

const getRequirementVersion = (ctx, story) =>
  buildRequirements({
    issue: ctx.gh.store.issueMap.get(story),
    commentList: ctx.gh.listStoredComments(story),
    humanList: ctx.config.humans,
  }).version;

const seedStoryPull = (
  ctx,
  story,
  {
    green = true,
    verdict = 'pass',
    mustfix = 0,
    mergeableList,
    headRef = `TOOLS-${story}/the-story`,
  } = {},
) => {
  const pr = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headRef,
    headPushedAt: ctx.clock.now().toISOString(),
    mergeableList,
  });

  ctx.gh.store.requiredCheckList = ['ci-ok'];

  if (green !== null) {
    ctx.gh.store.checkRunMap.set(HEAD_SHA, [
      green
        ? { name: 'ci-ok', status: 'completed', conclusion: 'success' }
        : { name: 'ci-ok', status: 'completed', conclusion: 'failure' },
    ]);
  }

  ctx.clock.advanceMinutes(1);

  if (verdict !== null) {
    ctx.gh.seedComment({
      number: pr,
      body: withMarker({
        role: 'code-reviewer',
        agent: 'code-reviewer-1',
        kind: 'review',
        sha: HEAD_SHA,
        verdict,
        mustfix,
        req: getRequirementVersion(ctx, story),
      }),
    });
  }

  ctx.clock.advanceMinutes(1);

  return pr;
};

const createAutoMergeHarness = (options = {}) =>
  createHarness({ config: createTestConfig({ autoMerge: true }), ...options });

const listWriteCallList = (ctx) => ctx.gh.store.writeList.map((write) => write.call);

const listStatusMarkerList = (ctx, number) =>
  ctx.gh
    .listStoredComments(number)
    .map((comment) => parseMarker(comment.body))
    .filter((marker) => marker?.kind === 'status');

const getIssueState = async (ctx, number) => {
  const { state } = await ctx.gh.getIssue(number);

  return state;
};

const createTwoInstanceConfig = () => {
  const config = createTestConfig();

  return {
    ...config,
    roles: { ...config.roles, 'team-lead': { ...config.roles['team-lead'], instances: 2 } },
  };
};

const createSeededHarness = (options) => {
  const harness = createHarness(options);

  seedStory(harness.ctx);

  return harness;
};

const createNoCriteriaScene = () => {
  const harness = createHarness();
  const story = seedStory(harness.ctx, { body: BODY_WITHOUT_CRITERIA });
  const next = seedStory(harness.ctx);

  return { harness, story, next };
};

const createPullScene = (harness, { phase, round, pull }) => {
  const story = seedHeldStory(harness.ctx, { phase, round });
  const pr = seedStoryPull(harness.ctx, story, pull);

  return { harness, story, pr };
};

const createMergeScene = (harness) => {
  const { story, pr } = createPullScene(harness, { phase: 'merge' });
  const dependent = harness.ctx.gh.seedIssue({
    labelList: ['story', 'blocked'],
    body: `Blocked by #${story}`,
  });

  mkdirSync(harness.paths.worktreePath, { recursive: true });

  return { harness, story, pr, dependent };
};

const closePullWithStory = (ctx, { story, pr }) => {
  ctx.gh.store.pullMap.get(pr).closesList = [story];
  ctx.gh.closePull(pr);
};

const seedConflictRound = (ctx, { story, conflict, authorLogin }) =>
  ctx.gh.seedComment({
    number: story,
    authorLogin,
    body: withMarker({
      role: 'team-lead',
      agent: 'team-lead-1',
      kind: 'status',
      phase: 'fix',
      conflict,
    }),
  });

const seedGateStatus = (ctx, story) =>
  ctx.gh.seedComment({
    number: story,
    body: withMarker({
      role: 'team-lead',
      agent: 'team-lead-1',
      kind: 'status',
      phase: 'gate',
    }),
  });

const moveMainAfterChecks = ({ ctx }) => {
  ctx.gh.store.workflowRunMap.set(HEAD_SHA, [
    { workflow_id: 1, status: 'completed', created_at: ctx.clock.isoAfterMinutes(-2) },
  ]);
  ctx.gh.store.mainCommitList.push({
    sha: 'new',
    committedAt: ctx.clock.isoAfterMinutes(-1),
    pathList: ['apps/api/src/main.ts'],
  });
};

const listRestartList = ({ ctx }) =>
  ctx.gh.store.writeList.filter(({ call }) => call === 'restartPullChecks');

const loseFirstWorktreeEntry = (deps) => {
  const { runProcess } = deps;
  const failureList = [
    {
      exitCode: 128,
      stdout: '',
      stderr:
        "fatal: could not open '.git/worktrees/tick/locked' for writing: No such file or directory",
    },
  ];

  deps.runProcess = async (call) =>
    (isWorktreeCall(call, 'add') && failureList.shift()) || runProcess(call);
};

const keepLostScratch = (deps, lostPath) => {
  const { runProcess } = deps;

  deps.runProcess = async (call) => {
    if (isWorktreeCall(call, 'list')) {
      return { exitCode: 0, stdout: `worktree ${lostPath}\n`, stderr: '' };
    }

    return isWorktreeCall(call, 'remove') && call.argList.includes(lostPath)
      ? { exitCode: 128, stdout: '', stderr: 'fatal' }
      : runProcess(call);
  };
};

const touchRiskyPath = (ctx, pr) => {
  ctx.gh.store.pullMap.get(pr).fileList = [{ filename: RISKY_FILE }];
};

const setHeadWithGreenCi = (ctx, pr, sha) => {
  ctx.clock.advanceMinutes(5);
  ctx.gh.setHead(pr, { sha, pushedAt: ctx.clock.isoAfterMinutes(0) });
  ctx.gh.store.checkRunMap.set(sha, ctx.gh.store.checkRunMap.get(HEAD_SHA));
  ctx.clock.advanceMinutes(5);
};

const createPhaseCaseList = (blockedCase) => [
  { phase: 'gate', ...blockedCase },
  { phase: 'merge', ...blockedCase },
];

const holdStory = (ctx, story) => ctx.gh.seedLabel({ number: story, labelName: 'needs human' });

const holdStoryAfterFirstTick = async (harness, story) => {
  await harness.run({ once: true });
  holdStory(harness.ctx, story);
  await harness.run();
};

const resumeStory = async (harness, story) => {
  await harness.ctx.gh.removeLabel(story, 'needs human');
  rmSync(harness.paths.stopPath);
  await harness.run({ once: true });
  await harness.run({ once: true });
};

const moveHeadBeforeMerge = (ctx, pr) => {
  const { mergePull } = ctx.gh;

  ctx.gh.mergePull = async (target) => {
    setHeadWithGreenCi(ctx, pr, NEXT_SHA);

    return mergePull(target);
  };
};

const expectLeftForHumanMerge = async (ctx, story) => {
  expect(listWriteCallList(ctx)).not.toContain('mergePull');
  expect(ctx.gh.getLabelNameList(story)).toContain('in progress');
  expect(await getIssueState(ctx, story)).toBe('open');
};

const expectNotifiedOnce = (harness, messagePattern) => {
  expect(harness.deps.notify).toHaveBeenCalledOnce();
  expect(harness.deps.notify.mock.calls[0][0].message).toMatch(messagePattern);
};

describe('buildClaudeArgList', () => {
  it('builds the headless command with the phase model and the per-tick budget', () => {
    expect(
      buildClaudeArgList({
        role: 'code-reviewer',
        agent: 'code-reviewer-1',
        model: REVIEW_MODEL,
        budgetUsd: 5,
        hasMcpConfig: true,
      }),
    ).toEqual([
      '-p',
      '/afk-code-reviewer code-reviewer-1',
      '--output-format',
      'json',
      '--permission-mode',
      'auto',
      '--permission-prompts',
      'none',
      '--model',
      REVIEW_MODEL,
      '--max-budget-usd',
      '5',
      '--effort',
      'medium',
      '--setting-sources',
      'project',
      '--strict-mcp-config',
      '--mcp-config',
      MCP_CONFIG,
    ]);
  });

  it('allows no MCP server at all when the project has no .mcp.json (#258)', () => {
    const argList = buildClaudeArgList({
      role: 'code-reviewer',
      agent: 'code-reviewer-1',
      model: REVIEW_MODEL,
      budgetUsd: 5,
      hasMcpConfig: false,
    });

    expect(argList).toContain('--strict-mcp-config');
    expect(argList).not.toContain('--mcp-config');
    expect(argList).not.toContain(MCP_CONFIG);
  });
});

describe('buildClaudeEnv', () => {
  it('keeps the environment and switches off what belongs to the owner (#258, #266)', () => {
    expect(buildClaudeEnv({ PATH: '/bin', ENABLE_CLAUDEAI_MCP_SERVERS: 'true' })).toEqual({
      PATH: '/bin',
      ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    });
  });

  it('switches the auto memory off, also when the shell of the runner forces it on (#266)', () => {
    expect(buildClaudeEnv({ CLAUDE_CODE_DISABLE_AUTO_MEMORY: '0' })).toMatchObject({
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    });
  });

  it('names the item of the tick, and never one inherited from outside (T-131)', () => {
    expect(buildClaudeEnv({ AFK_ITEM: '7' }, { item: 142 })).toMatchObject({ AFK_ITEM: '142' });
    expect(buildClaudeEnv({ AFK_ITEM: '7' }, { item: null })).not.toHaveProperty('AFK_ITEM');
  });

  it('drops a personal effort level, which would win over --effort (#258)', () => {
    expect(buildClaudeEnv({ CLAUDE_CODE_EFFORT_LEVEL: 'max' })).not.toHaveProperty(
      'CLAUDE_CODE_EFFORT_LEVEL',
    );
  });
});

describe('parseClaudeResult', () => {
  it('reads result, cost, duration and session from the JSON result', () => {
    expect(parseClaudeResult(createClaudeOutput({ result: 'x', costUsd: 0.5 }))).toEqual({
      result: 'x',
      costUsd: 0.5,
      durationMs: 4200,
      isError: false,
      subtype: 'success',
      sessionId: 'session-1',
      numTurns: 3,
      modelUsage: null,
      permissionDenialList: [],
    });
  });

  it('falls back to the last line when something was printed before the JSON', () => {
    expect(parseClaudeResult(`warning\n${createClaudeOutput({ result: 'y' })}`)?.result).toBe('y');
  });

  it.each([['plain text'], [''], ['[1,2]'], [undefined]])('returns null for %j', (output) => {
    expect(parseClaudeResult(output)).toBeNull();
  });

  it('reads a missing cost and duration as unknown, never as 0 (T-94)', () => {
    expect(parseClaudeResult('{"result":"AFK-NEXT: idle"}')).toMatchObject({
      costUsd: null,
      durationMs: null,
      isError: false,
    });
  });
});

describe('buildNotifyCommand', () => {
  it('runs a script hook with node, relative to the checkout that runs', () => {
    expect(
      buildNotifyCommand({
        command: 'scripts/afk/notify-macos.mjs',
        rootDir: '/repo',
        title: 'afk',
        message: 'hi',
      }),
    ).toEqual({
      command: process.execPath,
      argList: ['/repo/scripts/afk/notify-macos.mjs', '--title', 'afk', '--message', 'hi'],
    });
  });

  it('runs any other hook directly', () => {
    expect(
      buildNotifyCommand({
        command: '/usr/local/bin/ping-me',
        rootDir: '/repo',
        title: 't',
        message: 'm',
      }),
    ).toEqual({ command: '/usr/local/bin/ping-me', argList: ['--title', 't', '--message', 'm'] });
  });
});

describe('runChildProcess', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('captures stdout, stderr and the exit code', async () => {
    const result = await runChildProcess({
      command: process.execPath,
      argList: ['-e', 'process.stdout.write("out"); process.stderr.write("err"); process.exit(3)'],
    });

    expect(result).toMatchObject({ exitCode: 3, stdout: 'out', stderr: 'err', timedOut: false });
  });

  it('gives the child the environment it is called with, and its own one by default', async () => {
    const argList = ['-e', 'process.stdout.write(String(process.env.AFK_TEST_VALUE))'];

    vi.stubEnv('AFK_TEST_VALUE', 'inherited');

    const inherited = await runChildProcess({ command: process.execPath, argList });
    const given = await runChildProcess({
      command: process.execPath,
      argList,
      env: { AFK_TEST_VALUE: 'given' },
    });

    expect(inherited.stdout).toBe('inherited');
    expect(given.stdout).toBe('given');
  });

  it('kills a process that outlives its timeout', async () => {
    const result = await runChildProcess({
      command: process.execPath,
      argList: ['-e', 'setTimeout(() => {}, 10000)'],
      timeoutMs: 50,
    });

    expect(result.timedOut).toBe(true);
  });

  it('reports a command that cannot start', async () => {
    const result = await runChildProcess({ command: 'afk-no-such-command', argList: [] });

    expect(result.exitCode).toBeNull();
    expect(result.stderr).toMatch(/ENOENT/);
  });
});

describe('main', () => {
  it.each(['researcher', 'bug-hunter', 'product-manager'])(
    'refuses %s, which has no tickBudgetUsd',
    async (role) => {
      const harness = createHarness({ role });
      const { output, exitCode } = await runMain(
        (argList) => main(argList, createDepsFor(harness)),
        [role, '--once'],
      );

      expect(exitCode).toBe(EXIT_CODE.USAGE);
      expect(output.error.code).toBe('no-tick-budget');
      expect(harness.processCallList).toEqual([]);
    },
  );

  it.each([
    [[], /usage/],
    [['nobody'], /not a runnable role/],
    [['team-lead', '--instance', '2'], /exceeds the 1 configured instance/],
    [['team-lead', '--instance', 'zero'], /instance must be a positive integer/],
  ])('refuses %j', async (argList, pattern) => {
    const harness = createHarness();
    const { output, exitCode } = await runMain(
      (args) => main(args, createDepsFor(harness)),
      argList,
    );

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toMatch(pattern);
  });

  it('runs one tick with --once', async () => {
    const harness = createHarness();

    seedStory(harness.ctx);

    const { output, exitCode } = await runMain(
      (argList) => main(argList, createDepsFor(harness)),
      ['team-lead', '--once'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({ ok: true, reason: STOP_REASON.ONCE, tickCount: 1 });
    expect(harness.claudeCallList()).toHaveLength(1);
  });

  it('plans a tick with --dry-run: prints the command, spawns nothing, writes nothing', async () => {
    const harness = createHarness({ role: 'code-reviewer', dryRun: true });
    const pr = harness.ctx.gh.seedPull({ headSha: HEAD_SHA });
    const { output, exitCode } = await runMain(
      (argList) => main(argList, createDepsFor(harness)),
      ['code-reviewer', '--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output).toMatchObject({
      dryRun: true,
      agent: 'code-reviewer-1',
      item: pr,
      queue: { item: { number: pr, headSha: HEAD_SHA } },
      worktree: {
        path: harness.paths.worktreePath,
        created: false,
        plannedCommandList: [
          ['git', 'fetch', 'origin', 'main'],
          ['git', 'worktree', 'add', '--detach', harness.paths.worktreePath, 'origin/main'],
          ['pnpm', 'install', '--frozen-lockfile'],
        ],
      },
      modelCommand: {
        model: REVIEW_MODEL,
        cwd: harness.paths.worktreePath,
        command: [
          'claude',
          ...buildClaudeArgList({
            role: 'code-reviewer',
            agent: 'code-reviewer-1',
            model: REVIEW_MODEL,
            budgetUsd: 5,
            hasMcpConfig: false,
          }),
        ],
        env: {
          ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
          CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
          AFK_ITEM: String(pr),
        },
        devServerLock: false,
      },
      directive: null,
      plannedCallList: [],
    });
    expect(harness.processCallList).toEqual([]);
    expect(existsSync(harness.paths.worktreePath)).toBe(false);
    expect(existsSync(harness.paths.logDir)).toBe(false);
  });

  it('plans with the .mcp.json of the main checkout while the worktree does not exist (#258)', async () => {
    const harness = createHarness({ role: 'code-reviewer', dryRun: true });

    harness.ctx.gh.seedPull({ headSha: HEAD_SHA });
    writeFileSync(join(harness.root, MCP_CONFIG), '{}');

    const { output } = await runMain(
      (argList) => main(argList, createDepsFor(harness)),
      ['code-reviewer', '--dry-run'],
    );

    expect(output.modelCommand.command.slice(-2)).toEqual(['--mcp-config', MCP_CONFIG]);
  });
});

describe('runLoop: a lost worktree entry (#306)', () => {
  it('adds the instance worktree again when a parallel prune took its entry away', async () => {
    const harness = createHarness();

    seedStory(harness.ctx);
    loseFirstWorktreeEntry(harness.deps);
    await harness.run({ once: true });

    expect(harness.logList()[0].broken).toBeUndefined();
    expect(harness.claudeCallList()).toHaveLength(1);
  });
});

describe('runLoop: queue and model', () => {
  it('backs off on an empty queue without starting a model, and logs a 0 USD tick', async () => {
    const harness = createHarness();
    const result = await harness.run({ once: true });

    expect(result.exitCode).toBe(EXIT_CODE.OK);
    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.logList()).toEqual([
      expect.objectContaining({
        role: 'team-lead',
        instance: 1,
        agent: 'team-lead-1',
        item: null,
        costUsd: 0,
        directive: 'AFK-NEXT: idle',
      }),
    ]);
  });

  it('runs claude in the instance worktree with the role model for a new item', async () => {
    const harness = createHarness({
      claudeList: [
        { stdout: createClaudeOutput({ result: 'claimed\nAFK-NEXT: continue', costUsd: 2 }) },
      ],
    });
    const story = seedStory(harness.ctx);

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([
      {
        command: 'claude',
        argList: buildClaudeArgList({
          role: 'team-lead',
          agent: 'team-lead-1',
          model: TEAM_LEAD_MODEL,
          budgetUsd: 15,
          hasMcpConfig: false,
        }),
        cwd: harness.paths.worktreePath,
        env: { ...buildClaudeEnv(process.env), AFK_ITEM: String(story) },
        timeoutMs: expect.any(Number),
      },
    ]);
    expect(harness.logList()).toEqual([
      expect.objectContaining({
        item: story,
        phase: null,
        model: TEAM_LEAD_MODEL,
        costUsd: 2,
        durationMs: 4200,
        directive: 'AFK-NEXT: continue',
        sessionId: 'session-1',
      }),
    ]);
  });

  it('gives the tick the MCP servers of its own worktree, not of the main checkout (#258)', async () => {
    const harness = createHarness();

    seedStory(harness.ctx);
    writeFileSync(join(harness.root, MCP_CONFIG), '{}');
    await harness.run({ once: true });

    seedStory(harness.ctx);
    writeFileSync(join(harness.paths.worktreePath, MCP_CONFIG), '{}');
    await harness.run({ once: true });

    const [withoutConfig, withConfig] = harness.claudeCallList();

    expect(withoutConfig.argList).not.toContain('--mcp-config');
    expect(withConfig.argList.slice(-2)).toEqual(['--mcp-config', MCP_CONFIG]);
  });

  it('uses the phase model of a held item', async () => {
    const harness = createHarness();

    seedHeldStory(harness.ctx, { phase: 'implement' });
    await harness.run({ once: true });

    expect(harness.claudeCallList()[0].argList).toContain(IMPLEMENT_MODEL);
    expect(harness.logList()[0]).toMatchObject({ phase: 'implement', model: IMPLEMENT_MODEL });
  });

  it('creates the instance worktree from origin/main once and reuses it', async () => {
    const harness = createHarness({ stopAfterPauseMs: 1 });

    await harness.run();

    expect(harness.gitCallList()).toEqual([
      { command: 'git', argList: ['fetch', 'origin', 'main'], cwd: harness.root },
      {
        command: 'git',
        argList: ['worktree', 'add', '--detach', harness.paths.worktreePath, 'origin/main'],
        cwd: harness.root,
      },
    ]);

    rmSync(harness.paths.stopPath);

    const { output } = await harness.run({ once: true });

    expect(output.tickCount).toBe(1);
    expect(harness.gitCallList()).toHaveLength(2);
    expect(harness.installCallList()).toHaveLength(1);
  });

  it('installs the dependencies in a new instance worktree with the frozen lockfile', async () => {
    const harness = createHarness();

    await harness.run({ once: true });

    expect(harness.processCallList.slice(0, 3).map((call) => call.command)).toEqual([
      'git',
      'git',
      'pnpm',
    ]);
    expect(harness.installCallList()).toEqual([
      {
        command: 'pnpm',
        argList: ['install', '--frozen-lockfile'],
        cwd: harness.paths.worktreePath,
        timeoutMs: 600_000,
      },
    ]);
  });

  it('installs into an existing worktree that has no node_modules, without recreating it', async () => {
    const harness = createHarness();

    mkdirSync(harness.paths.worktreePath, { recursive: true });
    await harness.run({ once: true });

    expect(harness.gitCallList()).toEqual([]);
    expect(harness.installCallList()).toHaveLength(1);
    expect(existsSync(join(harness.paths.worktreePath, 'node_modules'))).toBe(true);
  });

  it('counts a failed install as a broken tick and retries it on the next tick', async () => {
    const harness = createHarness({
      installFailureList: [{ exitCode: 1, stdout: '', stderr: 'lockfile is outdated' }],
    });

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.logList()[0].broken).toMatch(/pnpm install --frozen-lockfile exited with 1/);

    await harness.run({ once: true });

    expect(harness.gitCallList()).toHaveLength(2);
    expect(harness.installCallList()).toHaveLength(2);
  });

  it('gives two instances of one role separate worktrees', () => {
    const first = getRuntimePaths('/repo', 'team-lead-1');
    const second = getRuntimePaths('/repo', 'team-lead-2');

    expect(first.worktreePath).toBe('/repo/.claude/worktrees/afk-team-lead-1');
    expect(second.worktreePath).toBe('/repo/.claude/worktrees/afk-team-lead-2');
    expect(first.stopPath).toBe(second.stopPath);
    expect(first.logDir).toBe(second.logDir);
  });

  it('runs two instances against separate worktrees and log files', async () => {
    const config = createTwoInstanceConfig();
    const first = createSeededHarness({ config });
    const second = createSeededHarness({ config, instance: 2 });

    await first.run({ once: true });
    await second.run({ once: true });

    expect(first.claudeCallList()[0].cwd).toMatch(/afk-team-lead-1$/);
    expect(second.claudeCallList()[0].cwd).toMatch(/afk-team-lead-2$/);
    expect(second.claudeCallList()[0].argList[1]).toBe('/afk-team-lead team-lead-2');
    expect(existsSync(join(second.paths.logDir, 'team-lead-2.jsonl'))).toBe(true);
  });
});

const failUpdates = (harness, count) => {
  for (let index = 0; index < count; index += 1) {
    harness.deps.updateCode.mockRejectedValueOnce(new Error('no network'));
  }
};

describe('runLoop: the update before a tick (#261)', () => {
  it('does no tick while the update fails, notifies once and tries again after the backoff', async () => {
    const harness = createSeededHarness({ stopAfterPauseMs: 16 * MS_PER_MINUTE });

    failUpdates(harness, 2);
    await harness.run();

    expect(harness.logList().map(({ broken = null }) => broken)).toEqual([
      'update: no network',
      'update: no network',
      null,
    ]);
    expect(harness.pauseByTickList.slice(0, 2)).toEqual([5 * MS_PER_MINUTE, 10 * MS_PER_MINUTE]);
    expect(harness.claudeCallList()).toHaveLength(1);
    expect(harness.deps.notify).toHaveBeenCalledTimes(1);
    expect(harness.deps.notify.mock.calls[0][0].message).toContain('no network');
  });

  it('never stops because of failed updates, however many there are', async () => {
    const harness = createSeededHarness({ stopAfterPauseMs: 100 * MS_PER_MINUTE });

    failUpdates(harness, BROKEN_TICK_LIMIT + 1);

    const { output } = await harness.run();

    expect(output.reason).toBe(STOP_REASON.KILL_SWITCH);
    expect(harness.claudeCallList().length).toBeGreaterThan(0);
  });

  it('notifies again when the update fails after it had worked', async () => {
    const harness = createSeededHarness({ stopAfterPauseMs: 20 * MS_PER_MINUTE });

    failUpdates(harness, 1);
    harness.deps.updateCode.mockResolvedValueOnce();
    failUpdates(harness, 1);
    await harness.run();

    expect(harness.deps.notify).toHaveBeenCalledTimes(2);
  });

  it('updates before every tick, and not at all while .afk/STOP exists', async () => {
    const harness = createHarness({
      claudeList: [{ stdout: createClaudeOutput({ result: 'AFK-NEXT: continue' }) }],
    });

    seedStory(harness.ctx);
    await harness.run({ once: true });
    await harness.run({ once: true });
    expect(harness.deps.updateCode).toHaveBeenCalledTimes(2);

    mkdirSync(join(harness.root, '.afk'), { recursive: true });
    writeFileSync(harness.paths.stopPath, '');
    await harness.run();
    expect(harness.deps.updateCode).toHaveBeenCalledTimes(2);
  });

  it('stops without a pause or a notice when a signal ends the update', async () => {
    const harness = createSeededHarness();
    const signal = { received: null };

    harness.deps.updateCode.mockImplementationOnce(async () => {
      signal.received = 'SIGTERM';
      throw new Error('pnpm install was ended');
    });

    const { output } = await harness.run({ getStopSignal: () => signal.received });

    expect(output).toMatchObject({ reason: STOP_REASON.SIGNAL, tickCount: 0 });
    expect(harness.deps.pause).not.toHaveBeenCalled();
    expect(harness.deps.notify).not.toHaveBeenCalled();
  });

  it('starts no tick when the signal comes during an update that works', async () => {
    const harness = createSeededHarness();
    const signal = { received: null };

    harness.deps.updateCode.mockImplementationOnce(async () => {
      signal.received = 'SIGTERM';
    });

    const { output } = await harness.run({ getStopSignal: () => signal.received });

    expect(output).toMatchObject({ reason: STOP_REASON.SIGNAL, tickCount: 0 });
    expect(harness.claudeCallList()).toHaveLength(0);
  });

  it('does not start a pause when the signal comes with the notice', async () => {
    const harness = createSeededHarness();
    const signal = { received: null };

    failUpdates(harness, 1);
    harness.deps.notify.mockImplementationOnce(async () => {
      signal.received = 'SIGTERM';
    });

    const { output } = await harness.run({ getStopSignal: () => signal.received });

    expect(output.reason).toBe(STOP_REASON.SIGNAL);
    expect(harness.deps.pause).not.toHaveBeenCalled();
  });

  it('waits the longest backoff when the new config has fewer steps than the old one', async () => {
    const config = createTestConfig({ backoffMinutes: [5, 10] });
    const harness = createHarness({ config, stopAfterPauseMs: 10 * MS_PER_MINUTE });

    await harness.run({ state: { backoffStep: 3 } });

    expect(harness.pauseByTickList).toEqual([10 * MS_PER_MINUTE]);
  });

  it('goes on with the counters of the process it replaced', async () => {
    const harness = createHarness({ claudeList: [createBrokenTick()] });

    seedStory(harness.ctx);

    const { output } = await harness.run({
      state: { tickCount: 7, brokenCount: BROKEN_TICK_LIMIT - 1 },
    });

    expect(output).toMatchObject({ reason: STOP_REASON.BROKEN_TICKS, tickCount: 8 });
  });
});

describe('runLoop: AFK-NEXT', () => {
  it('runs the next tick at once on continue', async () => {
    const harness = createHarness({
      claudeList: [
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: continue' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: stop done for now' }) },
      ],
    });

    seedStory(harness.ctx);

    const result = await harness.run();

    expect(result.output.tickCount).toBe(2);
    expect(harness.pauseByTickList).toEqual([0, 0]);
  });

  it('sleeps N seconds on wait N', async () => {
    const harness = createHarness({
      claudeList: [{ stdout: createClaudeOutput({ result: 'AFK-NEXT: wait 90' }) }],
      stopAfterPauseMs: 90_000,
    });

    seedStory(harness.ctx);
    await harness.run();

    expect(harness.pauseByTickList).toEqual([90_000]);
  });

  it('walks the backoff 5 → 10 → 20 → 30 → 30 minutes while idle', async () => {
    const totalMinutes = 5 + 10 + 20 + 30 + 30;
    const harness = createHarness({ stopAfterPauseMs: totalMinutes * MS_PER_MINUTE });

    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10, 20, 30, 30]);
    expect(harness.deps.pause.mock.calls.every(([ms]) => ms <= STOP_POLL_MS)).toBe(true);
  });

  it('resets the backoff after work', async () => {
    const harness = createHarness({
      claudeList: [
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: idle' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: idle' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: continue' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: idle' }) },
      ],
      stopAfterPauseMs: (5 + 10 + 5) * MS_PER_MINUTE,
    });

    seedStory(harness.ctx);
    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10, 0, 5]);
  });

  it('notifies on human, then idles, and does not repeat the same notice', async () => {
    const harness = createHarness({
      claudeList: [
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: human answer the grill on #3' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: human answer the grill on #3' }) },
      ],
      stopAfterPauseMs: 15 * MS_PER_MINUTE,
    });

    seedStory(harness.ctx);
    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10]);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
    expect(harness.deps.notify).toHaveBeenCalledWith({
      title: 'afk',
      message: 'team-lead-1 needs a human: answer the grill on #3',
    });
  });

  it('repeats a notice after other work came between', async () => {
    const harness = createHarness({
      claudeList: ['human answer #3', 'wait 5', 'human answer #3'].map((directive) => ({
        stdout: createClaudeOutput({ result: `AFK-NEXT: ${directive}` }),
      })),
      stopAfterPauseMs: 10 * MS_PER_MINUTE,
    });

    seedStory(harness.ctx);
    await harness.run();

    expect(harness.deps.notify).toHaveBeenCalledTimes(2);
  });

  it('notifies and exits on stop', async () => {
    const harness = createHarness({
      claudeList: [
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: stop claim on a closed issue' }) },
      ],
    });

    seedStory(harness.ctx);

    const result = await harness.run();

    expect(result.exitCode).toBe(EXIT_CODE.REFUSED);
    expect(result.output.reason).toBe(STOP_REASON.STOP_DIRECTIVE);
    expect(harness.deps.notify).toHaveBeenCalledWith({
      title: 'afk',
      message: 'team-lead-1 stopped: claim on a closed issue',
    });
  });
});

describe('runLoop: idleMinutes (#291)', () => {
  it('keeps the pause of a role with idleMinutes while its queue is empty, then takes a new PR', async () => {
    const harness = createHarness({
      role: 'code-reviewer',
      claudeList: [{ stdout: createClaudeOutput({ result: 'AFK-NEXT: stop reviewed' }) }],
    });
    const { pause } = harness.deps;
    const idleTickCount = 6;
    const idleMs = CODE_REVIEWER_IDLE_MINUTES * MS_PER_MINUTE;
    let pausedMs = 0;

    harness.deps.pause = async (milliseconds) => {
      await pause(milliseconds);
      pausedMs += milliseconds;

      if (pausedMs === idleTickCount * idleMs - STOP_POLL_MS) {
        harness.ctx.gh.seedPull({ headRef: 'TOOLS-9/late' });
      }
    };

    await harness.run();

    expect(harness.pauseByTickList).toEqual([...Array(idleTickCount).fill(idleMs), 0]);
    expect(harness.claudeCallList()).toHaveLength(1);
  });

  it('walks the backoff for a role with idleMinutes when a tick crashes', async () => {
    const harness = createHarness({
      role: 'code-reviewer',
      stopAfterPauseMs: (5 + 10) * MS_PER_MINUTE,
    });

    harness.deps.ctx.gh.listIssues = async () => {
      throw new Error('GitHub is down');
    };

    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10]);
  });

  it('walks the backoff for a role with idleMinutes when the update of the loop fails', async () => {
    const harness = createHarness({
      role: 'code-reviewer',
      stopAfterPauseMs: (5 + 10) * MS_PER_MINUTE,
    });

    failUpdates(harness, 2);
    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10]);
  });

  it('starts no idleMinutes pause when a stop signal came during the idle tick', async () => {
    const harness = createHarness({ role: 'code-reviewer' });
    const { gh } = harness.deps.ctx;
    const { listIssues } = gh;
    const signal = { received: null };

    gh.listIssues = async (...argList) => {
      signal.received = 'SIGTERM';

      return listIssues(...argList);
    };

    const { output } = await harness.run({ getStopSignal: () => signal.received });

    expect(output).toMatchObject({ reason: STOP_REASON.SIGNAL, tickCount: 1 });
    expect(harness.deps.pause).not.toHaveBeenCalled();
  });

  it('ends the idleMinutes pause early when .afk/STOP appears', async () => {
    const harness = createHarness({ role: 'code-reviewer', stopAfterPauseMs: MS_PER_MINUTE });

    const { output } = await harness.run();

    expect(output.reason).toBe(STOP_REASON.KILL_SWITCH);
    expect(harness.pauseByTickList).toEqual([MS_PER_MINUTE]);
  });

  it('walks the backoff for a role with idleMinutes when a paid tick ends idle', async () => {
    const harness = createHarness({
      role: 'code-reviewer',
      claudeList: [
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: idle' }) },
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: idle' }) },
      ],
      stopAfterPauseMs: (5 + 10) * MS_PER_MINUTE,
    });

    harness.ctx.gh.seedPull({ headRef: 'TOOLS-9/open' });
    await harness.run();

    expect(harness.pauseByTickList.map((ms) => ms / MS_PER_MINUTE)).toEqual([5, 10]);
  });
});

describe('runLoop: AFK-NEXT', () => {
  it.each([
    [
      'a missing directive',
      { stdout: createClaudeOutput({ result: 'I am done.' }) },
      'no-directive',
    ],
    ['output that is not JSON', { stdout: 'Error: boom', stderr: 'trace' }, 'no-json-result'],
    [
      'an error result',
      {
        stdout: createClaudeOutput({
          fieldMap: { is_error: true, subtype: 'error_max_budget_usd' },
        }),
      },
      'error-result:error_max_budget_usd',
    ],
    ['a hang', { stdout: '', timedOut: true }, 'timeout'],
    ['a crash', new Error('spawn claude ENOENT'), 'crash: spawn claude ENOENT'],
  ])('counts %s as a broken tick', async (_name, response, reason) => {
    const harness = createHarness({ claudeList: [response] });

    seedStory(harness.ctx);

    const result = await harness.run({ once: true });

    expect(result.exitCode).toBe(EXIT_CODE.FAILURE);
    expect(harness.logList()[0]).toMatchObject({ broken: reason, directive: null });
  });

  it('charges a tick whose cost is unknown at the tick budget and flags it (T-94)', async () => {
    const harness = createHarness({
      claudeList: [
        {
          stdout: createClaudeOutput({
            result: 'AFK-NEXT: continue',
            fieldMap: { total_cost_usd: undefined },
          }),
        },
        { stdout: '', timedOut: true },
      ],
    });
    const { tickBudgetUsd } = harness.ctx.config.roles['team-lead'];

    seedStory(harness.ctx);
    await harness.run({ once: true });
    await harness.run({ once: true });

    expect(harness.logList().map(({ costUsd, costUnknown }) => ({ costUsd, costUnknown }))).toEqual(
      [
        { costUsd: tickBudgetUsd, costUnknown: true },
        { costUsd: tickBudgetUsd, costUnknown: true },
      ],
    );
  });

  it('flags but does not charge a start-up failure with no output (T-94)', async () => {
    const harness = createHarness({
      claudeList: [{ exitCode: 1, stdout: '', stderr: 'Invalid API key' }],
    });

    seedStory(harness.ctx);
    await harness.run({ once: true });

    expect(harness.logList()[0]).toMatchObject({ costUsd: 0, costUnknown: true });
  });

  it.each([
    ['a signal ended it', { exitCode: null, signal: 'SIGKILL' }],
    ['it caught the signal and exited with 128 + n', { exitCode: 143, signal: null }],
    ['the lowest code of a signal', { exitCode: 129, signal: null }],
    ['the runner stopped it', { exitCode: 1, signal: null, timedOut: true }],
  ])('charges a killed run at the tick budget: %s (T-131)', async (_name, response) => {
    const harness = createHarness({ claudeList: [{ stdout: '', ...response }] });
    const { tickBudgetUsd } = harness.ctx.config.roles['team-lead'];

    seedStory(harness.ctx);
    await harness.run({ once: true });

    expect(harness.logList()[0]).toMatchObject({ costUsd: tickBudgetUsd, costUnknown: true });
  });

  it.each([
    ['could not start', { exitCode: null, stderr: 'spawn claude ENOENT' }],
    ['failed by itself with the code 128', { exitCode: 128, stderr: 'fatal' }],
  ])('does not charge a command that %s (T-131)', async (_name, response) => {
    const harness = createHarness({ claudeList: [{ signal: null, stdout: '', ...response }] });

    seedStory(harness.ctx);
    await harness.run({ once: true });

    expect(harness.logList()[0]).toMatchObject({ costUsd: 0, costUnknown: true });
  });

  it('does not flag a tick whose cost the CLI reported', async () => {
    const harness = createHarness({ claudeList: [{ stdout: createClaudeOutput({ costUsd: 0 }) }] });

    seedStory(harness.ctx);
    await harness.run({ once: true });

    expect(harness.logList()[0]).toMatchObject({ costUsd: 0 });
    expect(harness.logList()[0]).not.toHaveProperty('costUnknown');
  });

  it('logs the cost of a broken tick', async () => {
    const harness = createHarness({
      claudeList: [{ stdout: createClaudeOutput({ result: 'no directive', costUsd: 4.5 }) }],
    });

    seedStory(harness.ctx);
    await harness.run({ once: true });

    expect(harness.logList()[0].costUsd).toBe(4.5);
  });

  it(`stops after ${BROKEN_TICK_LIMIT} broken ticks in a row and notifies`, async () => {
    const harness = createHarness({
      claudeList: [createBrokenTick(), createBrokenTick(), createBrokenTick()],
    });

    seedStory(harness.ctx);

    const result = await harness.run();

    expect(result).toMatchObject({
      exitCode: EXIT_CODE.FAILURE,
      output: { reason: STOP_REASON.BROKEN_TICKS, tickCount: 3 },
    });
    expect(harness.deps.notify).toHaveBeenCalledWith({
      title: 'afk',
      message: 'team-lead-1 stopped: 3 broken ticks in a row (no-directive)',
    });
  });

  it('resets the broken count after a clean tick', async () => {
    const harness = createHarness({
      claudeList: [
        createBrokenTick(),
        createBrokenTick(),
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: continue' }) },
        createBrokenTick(),
        createBrokenTick(),
        { stdout: createClaudeOutput({ result: 'AFK-NEXT: stop enough' }) },
      ],
    });

    seedStory(harness.ctx);

    const result = await harness.run();

    expect(result.output).toMatchObject({ reason: STOP_REASON.STOP_DIRECTIVE, tickCount: 6 });
  });
});

describe('runLoop: usage records (AI-10)', () => {
  const RESULT_FIELD_MAP = {
    modelUsage: { 'claude-opus-5-6': { inputTokens: 5, costUSD: 1.25 } },
    permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'rm -r /tmp/private' } }],
  };

  it('stores one record of a tick that ran a model', async () => {
    const harness = createHarness({
      claudeList: [{ stdout: createClaudeOutput({ fieldMap: RESULT_FIELD_MAP }) }],
    });

    seedStory(harness.ctx);
    await harness.run({ once: true });

    const recordList = readRecordList(harness.paths.statsDir);

    expect(recordList).toEqual([
      expect.objectContaining({
        kind: 'tick',
        id: 'session-1',
        role: 'team-lead',
        costUsd: 1.25,
        usage: 'result',
        modelList: [
          expect.objectContaining({
            model: 'claude-opus-5-6',
            inputTokens: 5,
          }),
        ],
        deniedList: [
          {
            tool: 'Bash',
            program: 'rm',
            count: 1,
          },
        ],
      }),
    ]);
    expect(JSON.stringify(recordList)).not.toContain('private');
    expect(JSON.stringify(harness.logList())).not.toContain('private');
  });

  it('goes on when the record cannot be written', async () => {
    const harness = createHarness({ claudeList: [{ stdout: createClaudeOutput() }] });

    seedStory(harness.ctx);
    mkdirSync(dirname(harness.paths.statsDir), { recursive: true });
    writeFileSync(harness.paths.statsDir, 'a file in the place of the directory');

    const { output } = await harness.run({ once: true });

    expect(output).toMatchObject({ ok: true, reason: STOP_REASON.ONCE });
    expect(harness.logList()).toHaveLength(1);
  });
});

describe('runLoop: kill switch and budgets', () => {
  it('does not start a tick while .afk/STOP exists', async () => {
    const harness = createHarness();

    mkdirSync(join(harness.root, '.afk'), { recursive: true });
    writeFileSync(harness.paths.stopPath, '');

    const result = await harness.run();

    expect(result).toMatchObject({
      exitCode: EXIT_CODE.OK,
      output: { reason: STOP_REASON.KILL_SWITCH, tickCount: 0 },
    });
    expect(harness.processCallList).toEqual([]);
  });

  it('checks the kill switch before every tick and while sleeping', async () => {
    const harness = createHarness({ stopAfterPauseMs: 2 * MS_PER_MINUTE });

    const result = await harness.run();

    expect(result.output).toMatchObject({ reason: STOP_REASON.KILL_SWITCH, tickCount: 1 });
    expect(harness.pauseByTickList).toEqual([2 * MS_PER_MINUTE]);
  });

  it('notifies and exits when today’s logged cost reaches the daily cap', async () => {
    const harness = createHarness();
    const today = harness.ctx.now().toISOString();

    appendLogEntry(harness.paths.logDir, 'team-lead-1', { at: today, item: 1, costUsd: 100 });
    appendLogEntry(harness.paths.logDir, 'code-reviewer-1', { at: today, item: 2, costUsd: 50 });
    seedStory(harness.ctx);

    const result = await harness.run();

    expect(result).toMatchObject({
      exitCode: EXIT_CODE.REFUSED,
      output: { reason: STOP_REASON.DAILY_CAP, tickCount: 0, dailyCostUsd: 150 },
    });
    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
  });

  it('names the daily cap in the log line of the tick that did not run', async () => {
    const harness = createHarness();

    appendLogEntry(harness.paths.logDir, 'team-lead-1', {
      at: harness.ctx.now().toISOString(),
      item: 1,
      costUsd: 150,
    });
    seedStory(harness.ctx);
    await harness.run({ once: true });

    const entry = readLogEntryList(harness.paths.logDir).at(-1);

    expect(entry).toMatchObject({
      agent: 'team-lead-1',
      item: null,
      phase: null,
      costUsd: 0,
      directive: "AFK-NEXT: stop today's cost 150.00 USD reached budgets.dailyUsd 150",
    });
    expect(harness.deps.writeLine).toHaveBeenCalledExactlyOnceWith(entry);
  });

  it('ignores the cost of earlier days', async () => {
    const harness = createHarness();

    appendLogEntry(harness.paths.logDir, 'team-lead-1', {
      at: '2026-12-19T12:00:00.000Z',
      costUsd: 500,
    });

    const { output } = await harness.run({ once: true });

    expect(output.reason).toBe(STOP_REASON.ONCE);
  });

  it('sets needs human and releases the claim when the story cap is reached', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'implement' });

    appendLogEntry(harness.paths.logDir, 'team-lead-1', {
      at: '2026-12-18T12:00:00.000Z',
      item: story,
      costUsd: 150,
    });

    const result = await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.ctx.gh.getLabelNameList(story)).toEqual(['story', 'ready', 'needs human']);
    expect(result.output.lastTick.directive).toMatch(
      /^AFK-NEXT: human #\d+: logged cost 150\.00 USD/,
    );
    expect(harness.deps.notify).toHaveBeenCalledOnce();
  });
});

const stopAtCap = async ({ laterCostUsd = null } = {}) => {
  const harness = createHarness();
  const { storyUsd } = harness.ctx.config.budgets;
  const story = seedHeldStory(harness.ctx, { phase: 'implement' });
  const logCost = (agent, costUsd) => {
    appendLogEntry(harness.paths.logDir, agent, {
      at: harness.ctx.clock.now().toISOString(),
      item: story,
      costUsd,
    });
    harness.ctx.clock.advanceMinutes(1);
  };

  // The second log file sorts after the first one, although its entry is older.
  logCost('team-lead-2', storyUsd);
  await harness.run({ once: true });
  harness.ctx.clock.advanceMinutes(1);

  if (laterCostUsd !== null) {
    logCost('team-lead-1', laterCostUsd);
  }

  return { harness, story, storyUsd };
};

describe('runLoop: a story after its cap stop (T-130)', () => {
  it('works on after the human removed needs human, and counts from the stop', async () => {
    const { harness, story } = await stopAtCap();

    await harness.ctx.gh.removeLabel(story, 'needs human');
    await harness.run({ once: true });

    const stopList = harness.logList().filter((entry) => Object.hasOwn(entry, 'storyCapReached'));

    expect(stopList).toEqual([
      expect.objectContaining({
        item: story,
        storyCapReached: true,
        directive: expect.stringMatching(/removing "needs human" allows 30 USD more$/),
      }),
    ]);
    expect(harness.claudeCallList()).toHaveLength(1);
  });

  it('stops again once the ticks after the stop cost the cap once more', async () => {
    const { storyUsd } = createTestConfig().budgets;
    const { harness, story } = await stopAtCap({ laterCostUsd: storyUsd });

    await harness.ctx.gh.removeLabel(story, 'needs human');
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
  });

  it('counts everything while needs human is still there', async () => {
    const { harness, story } = await stopAtCap();

    // A release that failed leaves the claim, and a held item is offered with any label.
    seedClaim(harness.ctx, { number: story });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
  });

  it('does not start the count again after another stop', async () => {
    const harness = createHarness();
    const { storyUsd } = harness.ctx.config.budgets;
    const story = seedStory(harness.ctx);

    appendLogEntry(harness.paths.logDir, 'team-lead-1', {
      at: harness.ctx.clock.now().toISOString(),
      item: story,
      costUsd: storyUsd,
      directive: `AFK-NEXT: human #${story}: a command was denied`,
    });
    harness.ctx.clock.advanceMinutes(1);
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
  });
});

const seedReleasedStory = (ctx, { phase, round, body = STORY_BODY }) => {
  const story = seedStory(ctx, { body });

  ctx.gh.seedComment({
    number: story,
    body: withMarker({
      role: 'team-lead',
      agent: 'team-lead-1',
      kind: 'status',
      phase,
      ...(round === undefined ? {} : { round }),
    }),
  });
  ctx.clock.advanceMinutes(1);

  return story;
};

describe('runLoop: a story that resumes at the gates (T-131)', () => {
  it.each(['fix', 'gate', 'merge'])(
    'claims it and reads the gates without a model after %s',
    async (phase) => {
      const harness = createHarness();
      const story = seedReleasedStory(harness.ctx, { phase, round: 2 });

      seedStoryPull(harness.ctx, story, { green: null });
      await harness.run({ once: true });

      expect(harness.claudeCallList()).toEqual([]);
      expect(harness.ctx.gh.getLabelNameList(story)).toContain('in progress');
      expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({ phase: 'gate' });
      expect(listStatusMarkerList(harness.ctx, story).at(-1)).not.toHaveProperty('round');
      expect(harness.logList()[0]).toMatchObject({
        item: story,
        costUsd: 0,
        directive: `AFK-NEXT: wait ${GATE_WAIT_SECONDS}`,
      });
    },
  );

  it('starts the fix rounds again when a gate still fails', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'fix', round: 3 });

    seedStoryPull(harness.ctx, story, { green: false });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({
      phase: 'fix',
      round: '1',
    });
  });

  it('reads the gates of a story over its cap, because that costs nothing', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'gate' });

    appendLogEntry(harness.paths.logDir, 'team-lead-1', {
      at: harness.ctx.clock.now().toISOString(),
      item: story,
      costUsd: harness.ctx.config.budgets.storyUsd,
    });
    seedStoryPull(harness.ctx, story, { green: null });
    await harness.run({ once: true });

    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('needs human');
  });

  it('writes nothing and starts no model when another instance claims the story first', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'gate' });
    const statusCount = listStatusMarkerList(harness.ctx, story).length;
    const earlier = new Date(harness.ctx.clock.now().getTime() - 1000).toISOString();

    seedStoryPull(harness.ctx, story, { green: false });
    harness.ctx.sleep = async () => {
      harness.ctx.gh.seedComment({
        number: story,
        body: withMarker({ role: 'team-lead', agent: 'team-lead-2', kind: 'claim', at: earlier }),
        createdAt: earlier,
      });
    };
    await harness.run({ once: true });

    expect(listStatusMarkerList(harness.ctx, story)).toHaveLength(statusCount);
    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.logList()[0]).toMatchObject({ costUsd: 0, directive: 'AFK-NEXT: continue' });
  });

  it('names the phase before the gates in the status', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'fix' });

    seedStoryPull(harness.ctx, story, { green: null });
    await harness.run({ once: true });

    expect(harness.ctx.gh.listStoredComments(story).at(-1).body).toContain(
      'The last phase was fix.',
    );
  });

  it('asks for the acceptance criteria before it resumes', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'gate', body: BODY_WITHOUT_CRITERIA });

    seedStoryPull(harness.ctx, story, { green: null });
    await harness.run({ once: true });

    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
  });

  it('leaves an answer to needs input to the model', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'gate' });

    harness.ctx.gh.seedLabel({ number: story, labelName: 'needs input' });
    harness.ctx.clock.advanceMinutes(1);
    harness.ctx.gh.seedComment({ number: story, body: 'Yes, keep the old amount.' });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toHaveLength(1);
  });

  it('leaves another phase and the takeover of a stale claim to the model', async () => {
    const harness = createHarness();
    const story = seedReleasedStory(harness.ctx, { phase: 'review' });

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toHaveLength(1);

    const staleHarness = createHarness({ config: createTwoInstanceConfig() });

    seedHeldStory(staleHarness.ctx, { agent: 'team-lead-2', phase: 'gate' });
    staleHarness.ctx.clock.advanceMinutes(staleHarness.ctx.config.claim.ttlMinutes + 1);
    await staleHarness.run({ once: true });

    expect(staleHarness.claudeCallList()).toHaveLength(1);
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
  });

  it('plans the claim in a dry run and writes nothing', async () => {
    const harness = createHarness({ dryRun: true });
    const story = seedReleasedStory(harness.ctx, { phase: 'gate' });

    seedStoryPull(harness.ctx, story, { green: null });

    const { output } = await runMain(
      (argList) => main(argList, createDepsFor(harness)),
      ['team-lead', '--dry-run'],
    );

    expect(output).toMatchObject({ item: story, gates: { result: 'pending' } });
    expect(output).not.toHaveProperty('modelCommand');
    expect(listWriteCallList(harness.ctx)).toEqual([]);
  });
});

describe('runLoop: a story without acceptance criteria', () => {
  it('asks the human before the first paid tick, then takes the next story', async () => {
    const { harness, story, next } = createNoCriteriaScene();

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
    expect(harness.logList().at(-1)).toMatchObject({ item: story, costUsd: 0 });
    expect(harness.logList().at(-1).directive).toMatch(/^AFK-NEXT: human .*Acceptance criteria/);
    expect(parseMarker(harness.ctx.gh.listStoredComments(story).at(-1).body)).toMatchObject({
      kind: 'report',
    });

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toHaveLength(1);
    expect(harness.logList().at(-1).item).toBe(next);
  });

  it('writes nothing in a dry run', async () => {
    const harness = createHarness({ dryRun: true });

    seedStory(harness.ctx, { body: BODY_WITHOUT_CRITERIA });
    await harness.run({ once: true });

    expect(harness.ctx.gh.store.writeList).toEqual([]);
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('does not ask for criteria on a concept', async () => {
    const harness = createHarness({ role: 'product-manager' });

    harness.ctx.gh.seedIssue({ labelList: ['approved concept'] });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toHaveLength(1);
  });
});

describe('parseUiFlag', () => {
  it.each([
    ['Implemented.\nUI: no', 'no'],
    ['UI: YES\nKNOWLEDGE-DELTA: none', 'yes'],
    ['UI: yes\nRe-checked after the fix.\nUI: no', 'no'],
    ['UI: no\nUI: yes', 'yes'],
    ['No UI line here (UI: no inline).', null],
    ['', null],
  ])('reads the last UI line of %j as %s', (body, expected) => {
    expect(parseUiFlag(body)).toBe(expected);
  });
});

describe('runLoop: dev-server lock', () => {
  it('holds the devserver machine lock around a review-phase tick', async () => {
    const harness = createHarness();

    seedHeldStory(harness.ctx, { phase: 'review' });
    await harness.run({ once: true });

    expect(harness.lockEventList).toEqual(['acquire afk team-lead-1 review visual QA', 'release']);
    expect(harness.claudeCallList()[0].argList).toContain(REVIEW_MODEL);
  });

  it('takes the lock for a review of a story the implementer marked UI: yes', async () => {
    const harness = createHarness();

    seedHeldStory(harness.ctx, { phase: 'review', statusText: 'Implemented.\nUI: yes' });
    await harness.run({ once: true });

    expect(harness.lockEventList).toEqual(['acquire afk team-lead-1 review visual QA', 'release']);
  });

  it('runs the review of a UI: no story without the lock', async () => {
    const harness = createHarness();

    seedHeldStory(harness.ctx, {
      phase: 'review',
      statusText: 'Implemented.\nUI: no\nKNOWLEDGE-DELTA: none',
    });
    await harness.run({ once: true });

    expect(harness.lockEventList).toEqual([]);
    expect(harness.claudeCallList()[0].argList).toContain(REVIEW_MODEL);
  });

  it('does not take the lock for other phases', async () => {
    const harness = createHarness();

    seedHeldStory(harness.ctx, { phase: 'implement' });
    await harness.run({ once: true });

    expect(harness.lockEventList).toEqual([]);
  });

  it('waits when another process holds the lock', async () => {
    const harness = createHarness();

    harness.deps.acquireDevServerLock = vi.fn(async () => {
      throw new LockTimeoutError({ name: 'devserver', owner: { pid: 1 }, timeoutMs: 1 });
    });
    seedHeldStory(harness.ctx, { phase: 'review' });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.logList()[0].directive).toBe(`AFK-NEXT: wait ${LOCK_WAIT_SECONDS}`);
  });

  it('releases the lock when the model run crashes', async () => {
    const harness = createHarness({ claudeList: [new Error('boom')] });

    seedHeldStory(harness.ctx, { phase: 'review' });
    await harness.run({ once: true });

    expect(harness.lockEventList.at(-1)).toBe('release');
  });
});

describe('runLoop: the bug hunter (SDD-09)', () => {
  it('holds the dev server for the whole hunt', async () => {
    const harness = createHarness({ role: 'bug-hunter' });

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toHaveLength(1);
    expect(harness.lockEventList).toEqual(['acquire afk bug-hunter-1 visual QA', 'release']);
  });

  it('starts no model while the limit of open bugs is reached', async () => {
    const config = createTestConfig();
    const harness = createHarness({ role: 'bug-hunter', config });

    for (let index = 0; index < config.backpressure.bugs; index += 1) {
      harness.ctx.gh.seedIssue({ labelList: ['bug', 'story'] });
    }

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.lockEventList).toEqual([]);
  });
});

describe('runLoop: gate and merge phases run without a model', () => {
  it('waits on pending CI at 0 USD', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    seedStoryPull(harness.ctx, story, { green: null });
    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.logList()[0]).toMatchObject({
      phase: 'gate',
      costUsd: 0,
      directive: `AFK-NEXT: wait ${GATE_WAIT_SECONDS}`,
      gates: { result: 'pending', waitingOnList: ['ci'] },
    });
  });

  it('moves to merge when every gate passes and auto-merge is on', async () => {
    const harness = createAutoMergeHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    seedStoryPull(harness.ctx, story);
    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toBe('AFK-NEXT: continue');
    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({ phase: 'merge' });
  });

  it('moves to fix with the next round when CI fails', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate', round: 1 });

    seedStoryPull(harness.ctx, story, { green: false });
    await harness.run({ once: true });

    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({
      phase: 'fix',
      round: '2',
    });
  });

  it('sets needs human once the fix rounds are spent', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate', round: 3 });

    seedStoryPull(harness.ctx, story, { verdict: 'changes', mustfix: 2 });

    const result = await harness.run({ once: true });

    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(result.output.lastTick.directive).toMatch(/after 3 fix rounds/);
  });

  it('asks the human when the PR waits on approval of a risky path', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story);

    harness.ctx.gh.store.pullMap.get(pr).fileList = [{ filename: 'scripts/afk/queue.mjs' }];
    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toBe(`AFK-NEXT: human PR #${pr} waits on a human`);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
  });

  it('stops when the story has no open PR', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    const result = await harness.run();

    expect(result.output.reason).toBe(STOP_REASON.STOP_DIRECTIVE);
    expect(result.output.lastTick.directive).toBe(
      `AFK-NEXT: stop #${story}: no open PR from a TOOLS-${story}/* branch`,
    );
  });
});

describe('runLoop: gate and merge phases run without a model', () => {
  it('finds the pull request of a story by the branch prefix of the config', async () => {
    const harness = createHarness({
      config: createTestConfig({ autoMerge: true, project: OTHER_PROJECT }),
    });
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });

    harness.ctx.gh.seedPull({ headRef: `TOOLS-${story}/the-story` });

    const pr = seedStoryPull(harness.ctx, story, { headRef: `DOCKET-${story}/the-story` });

    await harness.run({ once: true });

    expect(harness.logList()[0].merge).toMatchObject({ pr, mergedBy: 'runner' });
    expect(await getIssueState(harness.ctx, story)).toBe('closed');
  });

  it('finishes a story whose merged pull request has the branch prefix of the config', async () => {
    const harness = createHarness({ config: createTestConfig({ project: OTHER_PROJECT }) });
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story, { headRef: `DOCKET-${story}/the-story` });

    harness.ctx.gh.closePull(pr);
    await harness.run({ once: true });

    expect(harness.logList()[0].merge).toMatchObject({ pr, mergedBy: 'human' });
  });

  it('takes no pull request with another prefix, and names the one of the config', async () => {
    const harness = createHarness({ config: createTestConfig({ project: OTHER_PROJECT }) });
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    harness.ctx.gh.closePull(seedStoryPull(harness.ctx, story));

    const open = await harness.run({ once: true });

    await harness.ctx.gh.closeIssue(story);

    const closed = await harness.run({ once: true });

    expect(open.output.lastTick.directive).toBe(
      `AFK-NEXT: stop #${story}: no open PR from a DOCKET-${story}/* branch`,
    );
    expect(closed.output.lastTick.directive).toBe(
      `AFK-NEXT: stop #${story} is closed under a claim of team-lead-1 and has no merged PR from a DOCKET-${story}/* branch`,
    );
  });

  it('merges at the gated head SHA, closes the story, unblocks, releases and removes the worktree', async () => {
    const { harness, story, pr, dependent } = createMergeScene(createAutoMergeHarness());

    await harness.run({ once: true });

    expect(harness.ctx.gh.store.writeList.map((write) => write.call)).toContain('mergePull');
    expect(
      harness.ctx.gh.store.writeList.find((write) => write.call === 'mergePull').argList,
    ).toEqual([pr, HEAD_SHA]);
    expect(await getIssueState(harness.ctx, story)).toBe('closed');
    expect(harness.ctx.gh.getLabelNameList(dependent)).toEqual(['story', 'ready']);
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(harness.gitCallList().slice(-2)).toEqual([
      {
        command: 'git',
        argList: ['worktree', 'remove', harness.paths.worktreePath],
        cwd: harness.root,
      },
      { command: 'git', argList: ['worktree', 'list', '--porcelain'], cwd: harness.root },
    ]);
    expect(harness.logList()[0]).toMatchObject({
      costUsd: 0,
      directive: 'AFK-NEXT: continue',
      merge: {
        pr,
        headSha: HEAD_SHA,
        mergedBy: 'runner',
        released: true,
        worktree: { removed: true },
      },
    });
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('names the lost scratch worktrees that git kept in the run log (#440)', async () => {
    const { harness } = createMergeScene(createAutoMergeHarness());
    const lostPath = join(harness.paths.worktreePath, '.afk/scratch/old');

    keepLostScratch(harness.deps, lostPath);
    await harness.run({ once: true });

    expect(harness.logList()[0].merge.worktree).toEqual({
      removed: true,
      leftScratchList: [lostPath],
    });
  });

  it('releases the claim and the worktree when the blocked list is stale (#290)', async () => {
    const { harness, story } = createMergeScene(createAutoMergeHarness());
    const moved = harness.ctx.gh.seedIssue({
      labelList: ['story', 'ready'],
      body: `Blocked by #${harness.ctx.gh.seedIssue({ state: 'closed' })}`,
    });

    stubStaleBlockedList(harness.ctx, moved);
    await harness.run({ once: true });

    expect(await getIssueState(harness.ctx, story)).toBe('closed');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(harness.logList()[0]).toMatchObject({
      directive: 'AFK-NEXT: continue',
      merge: { released: true, worktree: { removed: true } },
    });
  });

  it('goes back to the gate phase instead of merging when a gate no longer passes', async () => {
    const harness = createAutoMergeHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });

    seedStoryPull(harness.ctx, story, { green: false });
    await harness.run({ once: true });

    expect(harness.ctx.gh.store.writeList.map((write) => write.call)).not.toContain('mergePull');
    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({ phase: 'gate' });
  });
});

describe('runLoop: merge conflicts', () => {
  it.each([
    ['gate', undefined],
    ['gate', 3],
    ['merge', 2],
  ])('goes from %s to fix and leaves the fix round at %s', async (phase, round) => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase, round });

    seedStoryPull(harness.ctx, story, { green: null, verdict: null, mergeableList: [false] });
    await harness.run({ once: true });

    const status = listStatusMarkerList(harness.ctx, story).at(-1);

    expect(status).toMatchObject({ phase: 'fix', conflict: '1' });
    expect(status.round).toBe(round?.toString());
    expect(harness.ctx.gh.listStoredComments(story).at(-1).body).toContain(
      'merge `origin/main` into the branch',
    );
    expect(harness.logList()[0]).toMatchObject({
      costUsd: 0,
      directive: 'AFK-NEXT: continue',
      gates: { result: 'fail', failedList: ['mergeable'] },
    });
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('spends a fix round when another gate fails as well, and names the conflict', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate', round: 1 });

    seedStoryPull(harness.ctx, story, { verdict: 'changes', mustfix: 1, mergeableList: [false] });
    await harness.run({ once: true });

    const status = listStatusMarkerList(harness.ctx, story).at(-1);

    expect(status).toMatchObject({ phase: 'fix', round: '2' });
    expect(status).not.toHaveProperty('conflict');
    expect(harness.ctx.gh.listStoredComments(story).at(-1).body).toContain(
      'merge conflict with `main`',
    );
  });

  it('asks the human once the conflict rounds of the claim are spent', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    for (const conflict of [1, 2, 3]) {
      seedConflictRound(harness.ctx, { story, conflict });
      seedGateStatus(harness.ctx, story);
    }

    seedStoryPull(harness.ctx, story, { mergeableList: [false] });

    const result = await harness.run({ once: true });

    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(result.output.lastTick.directive).toMatch(/after 3 conflict rounds$/);
  });

  it('does not count the conflict rounds before the current claim', async () => {
    const harness = createHarness();
    const { ctx } = harness;
    const story = seedStory(ctx);

    for (const conflict of [1, 2, 3]) {
      seedConflictRound(ctx, { story, conflict });
    }

    seedClaim(ctx, { number: story });
    seedGateStatus(ctx, story);
    seedStoryPull(ctx, story, { mergeableList: [false] });
    await harness.run({ once: true });

    expect(listStatusMarkerList(ctx, story).at(-1)).toMatchObject({ phase: 'fix', conflict: '1' });
  });

  it('does not count a conflict round forged by an outsider', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    for (const conflict of [1, 2, 3]) {
      seedConflictRound(harness.ctx, { story, conflict, authorLogin: OUTSIDER_LOGIN });
    }

    seedStoryPull(harness.ctx, story, { mergeableList: [false] });
    await harness.run({ once: true });

    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({
      phase: 'fix',
      conflict: '1',
    });
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('needs human');
  });

  it('does not repeat the ready notice after a tick that waited only on GitHub', async () => {
    const harness = createHarness({ stopAfterPauseMs: 3 * HUMAN_PAUSE_MS });
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    seedStoryPull(harness.ctx, story, { mergeableList: [true, null, null, null, null, true] });
    await harness.run();

    expect(harness.logList().map((entry) => entry.directive)).toEqual([
      expect.stringMatching(/ready for a human merge$/),
      `AFK-NEXT: wait ${GATE_WAIT_SECONDS}`,
      expect.stringMatching(/ready for a human merge$/),
    ]);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
  });

  it('waits while GitHub computes the mergeability, then tells the human once', async () => {
    const { harness, story, pr } = createPullScene(
      createHarness({
        stopAfterPauseMs: MERGEABILITY_WAIT_LIMIT * GATE_WAIT_SECONDS * 1000 + 5 * MS_PER_MINUTE,
      }),
      { phase: 'gate', pull: { mergeableList: [null] } },
    );

    await harness.run();

    const directiveList = harness.logList().map((entry) => entry.directive);
    const waitList = directiveList.slice(0, MERGEABILITY_WAIT_LIMIT - 1);

    expect(waitList).toEqual(waitList.map(() => `AFK-NEXT: wait ${GATE_WAIT_SECONDS}`));
    expect(directiveList.length).toBeGreaterThan(MERGEABILITY_WAIT_LIMIT);
    expect(new Set(directiveList.slice(MERGEABILITY_WAIT_LIMIT - 1))).toEqual(
      new Set([
        `AFK-NEXT: human PR #${pr}: GitHub has not said for ${MERGEABILITY_WAIT_LIMIT} ticks or more whether it can be merged`,
      ]),
    );
    expect(harness.logList()[0].gates.waitingOnList).toEqual(['github']);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
    expect(listStatusMarkerList(harness.ctx, story)).toHaveLength(1);
  });

  it('starts the count of waits again after a tick that knew the answer', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const waitGates = { waitingOnList: ['github'] };

    for (const gates of [waitGates, waitGates, waitGates, { waitingOnList: ['ci'] }, waitGates]) {
      appendLogEntry(harness.paths.logDir, 'team-lead-1', { item: story, gates });
    }

    seedStoryPull(harness.ctx, story, { mergeableList: [null] });
    await harness.run({ once: true });

    expect(harness.logList().at(-1).directive).toBe(`AFK-NEXT: wait ${GATE_WAIT_SECONDS}`);
  });
});

describe('runLoop: main moved after CI (T-153)', () => {
  it('runs CI again and does not merge when main moved after it', async () => {
    const { harness, pr } = createPullScene(createHarness(), { phase: 'gate' });

    moveMainAfterChecks(harness);
    await harness.run({ once: true });

    expect(listRestartList(harness)).toEqual([expect.objectContaining({ argList: [pr] })]);
    expect(harness.logList()[0]).toMatchObject({
      costUsd: 0,
      directive: `AFK-NEXT: wait ${GATE_WAIT_SECONDS}`,
      gates: { waitingOnList: ['main'] },
    });
  });

  it('does not run CI again while the reviewer still has to answer', async () => {
    const { harness } = createPullScene(createHarness(), {
      phase: 'gate',
      pull: { verdict: null },
    });

    moveMainAfterChecks(harness);
    await harness.run({ once: true });

    expect(listRestartList(harness)).toEqual([]);
    expect(harness.logList()[0].gates.waitingOnList).toEqual(['main', 'reviewer']);
  });

  it('does not count the ticks that waited on the human as restarts', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });

    seedStoryPull(harness.ctx, story);

    for (let tick = 0; tick < CHECK_RESTART_LIMIT; tick += 1) {
      appendLogEntry(harness.paths.logDir, 'team-lead-1', {
        item: story,
        gates: { waitingOnList: ['main', 'human'] },
      });
    }

    moveMainAfterChecks(harness);
    await harness.run({ once: true });

    expect(listRestartList(harness)).toHaveLength(1);
  });

  it('tells the human when CI does not start again', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story);

    for (let tick = 0; tick < CHECK_RESTART_LIMIT; tick += 1) {
      appendLogEntry(harness.paths.logDir, 'team-lead-1', {
        item: story,
        gates: { waitingOnList: ['main'] },
      });
    }

    moveMainAfterChecks(harness);
    await harness.run({ once: true });

    expect(listRestartList(harness)).toEqual([]);
    expect(harness.logList().at(-1).directive).toBe(
      `AFK-NEXT: human PR #${pr}: CI did not start again with the new main after ${CHECK_RESTART_LIMIT} tries`,
    );
  });
});

describe('runLoop: human-merge stage (autoMerge off)', () => {
  it('stops at a passed gate: no merge call, the claim is kept, the human is notified once', async () => {
    const { harness, story, pr } = createPullScene(
      createHarness({ stopAfterPauseMs: 2 * HUMAN_PAUSE_MS }),
      { phase: 'gate', round: 1 },
    );

    await harness.run();

    const directive = `AFK-NEXT: human PR #${pr} passed every gate at ${HEAD_SHA.slice(0, 7)} and is ready for a human merge`;

    expect(harness.logList().map((entry) => entry.directive)).toEqual([directive, directive]);
    expect(harness.logList()[0]).toMatchObject({
      costUsd: 0,
      gates: { pr, result: 'pass', readyForHumanMerge: true },
    });
    await expectLeftForHumanMerge(harness.ctx, story);
    expect(listStatusMarkerList(harness.ctx, story).slice(1)).toEqual([
      expect.objectContaining({ phase: 'merge', round: '1' }),
    ]);
    expectNotifiedOnce(harness, /ready for a human merge/);
    expect(harness.pauseByTickList[0]).toBe(HUMAN_PAUSE_MS);
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('does not merge from the merge phase either, and keeps the heartbeat fresh', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });

    seedStoryPull(harness.ctx, story);
    harness.ctx.clock.advanceMinutes(40);
    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toMatch(/ready for a human merge$/);
    expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');
    expect(listWriteCallList(harness.ctx)).toEqual(['updateComment']);
  });

  it('goes to fix when a gate fails while the PR waits for the human', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });

    seedStoryPull(harness.ctx, story, { green: false });
    await harness.run({ once: true });

    expect(listStatusMarkerList(harness.ctx, story).at(-1)).toMatchObject({
      phase: 'fix',
      round: '1',
    });
  });

  it('finishes the story after the human merged the PR and GitHub closed the story', async () => {
    const { harness, story, pr, dependent } = createMergeScene(createHarness());

    closePullWithStory(harness.ctx, { story, pr });
    await harness.run({ once: true });

    expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');
    expect(listWriteCallList(harness.ctx)).not.toContain('closeIssue');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(harness.ctx.gh.getLabelNameList(dependent)).toEqual(['story', 'ready']);
    expect(existsSync(harness.paths.worktreePath)).toBe(false);
    expect(harness.logList()[0]).toMatchObject({
      item: story,
      costUsd: 0,
      directive: 'AFK-NEXT: continue',
      merge: { pr, mergedBy: 'human', released: true, worktree: { removed: true } },
    });
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('closes the story itself when the human merge left it open', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story);

    harness.ctx.gh.closePull(pr);
    await harness.run({ once: true });

    expect(await getIssueState(harness.ctx, story)).toBe('closed');
    expect(harness.ctx.gh.getLabelNameList(story)).not.toContain('in progress');
    expect(harness.logList()[0]).toMatchObject({
      directive: 'AFK-NEXT: continue',
      merge: { pr, mergedBy: 'human', released: true },
    });
  });

  it('idles on the next tick once the story is finished', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });
    const pr = seedStoryPull(harness.ctx, story);

    closePullWithStory(harness.ctx, { story, pr });
    await harness.run({ once: true });
    await harness.run({ once: true });

    expect(harness.logList().map((entry) => entry.directive)).toEqual([
      'AFK-NEXT: continue',
      'AFK-NEXT: idle',
    ]);
  });
});

describe('runLoop: human-merge stage (autoMerge off)', () => {
  it('stops when the PR was closed without a merge', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story);

    harness.ctx.gh.closePull(pr, { merged: false });

    const result = await harness.run();

    expect(result.output.lastTick.directive).toBe(
      `AFK-NEXT: stop #${story}: no open PR from a TOOLS-${story}/* branch`,
    );
    expect(harness.ctx.gh.getLabelNameList(story)).toContain('in progress');
  });

  it('stops when a held story was closed by hand without a merged PR', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'implement' });

    await harness.ctx.gh.closeIssue(story);

    const result = await harness.run();

    expect(result.output.reason).toBe(STOP_REASON.STOP_DIRECTIVE);
    expect(result.output.lastTick.directive).toMatch(
      new RegExp(`^AFK-NEXT: stop #${story} is closed under a claim of team-lead-1`),
    );
    expect(harness.claudeCallList()).toEqual([]);
  });

  it('ignores a merged PR of another story and a merged fork PR', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const other = harness.ctx.gh.seedPull({ headRef: `TOOLS-${story}0/other-story` });
    const fork = harness.ctx.gh.seedPull({ headRef: `TOOLS-${story}/forged`, isFork: true });

    harness.ctx.gh.closePull(other);
    harness.ctx.gh.closePull(fork);

    const result = await harness.run();

    expect(result.output.lastTick.directive).toMatch(/^AFK-NEXT: stop .*no open PR/);
  });

  it('stops instead of finishing when a merged PR and several open PRs share the story prefix', async () => {
    const harness = createHarness();
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const merged = seedStoryPull(harness.ctx, story);

    harness.ctx.gh.closePull(merged);
    harness.ctx.gh.seedPull({ headRef: `TOOLS-${story}/second` });
    harness.ctx.gh.seedPull({ headRef: `TOOLS-${story}/third` });

    const result = await harness.run();

    expect(result.output.lastTick.directive).toBe(
      `AFK-NEXT: stop #${story}: 2 open PRs from TOOLS-${story}/* branches`,
    );
    expect(harness.ctx.gh.getLabelNameList(story)).toContain('in progress');
  });

  it('plans the cleanup in a dry run without writing', async () => {
    const harness = createHarness({ dryRun: true });
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });
    const pr = seedStoryPull(harness.ctx, story);

    harness.ctx.gh.closePull(pr);

    const { output } = await runMain(
      (argList) => main(argList, () => harness.deps),
      ['team-lead', '--dry-run'],
    );

    expect(output).toMatchObject({ item: story, merge: { pr, mergedBy: 'human' } });
    expect(output.plannedCallList.map((planned) => planned.call)).toContain('closeIssue');
    expect(harness.ctx.gh.store.writeList).toEqual([]);
  });
});

describe('runLoop: auto-merge merges only what passed every gate', () => {
  const BLOCKED_CASE_LIST = [
    {
      name: 'a risky path without approved',
      arrange: touchRiskyPath,
      directive: WAITS_ON_HUMAN,
      nextPhase: 'gate',
    },
    {
      name: 'a risky path whose approved is older than the head',
      arrange: (ctx, pr) => {
        touchRiskyPath(ctx, pr);
        ctx.gh.seedLabel({ number: pr, labelName: 'approved' });
        setHeadWithGreenCi(ctx, pr, HEAD_SHA);
      },
      directive: WAITS_ON_HUMAN,
      nextPhase: 'gate',
    },
    {
      name: 'a risky path approved by an outsider',
      arrange: (ctx, pr) => {
        touchRiskyPath(ctx, pr);
        ctx.gh.seedLabel({ number: pr, labelName: 'approved', actorLogin: OUTSIDER_LOGIN });
      },
      directive: WAITS_ON_HUMAN,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the pull request',
      arrange: (ctx, pr) => ctx.gh.seedLabel({ number: pr, labelName: 'needs human' }),
      directive: WAITS_ON_HUMAN,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the story',
      arrange: (ctx, _pr, story) => holdStory(ctx, story),
      directive: HOLDS_STORY,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the story and on the pull request',
      arrange: (ctx, pr, story) => {
        holdStory(ctx, story);
        ctx.gh.seedLabel({ number: pr, labelName: 'needs human' });
      },
      directive: HOLDS_STORY,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the story, with a red CI',
      pull: { green: false },
      arrange: (ctx, _pr, story) => holdStory(ctx, story),
      directive: HOLDS_STORY,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the story, with a merge conflict',
      pull: { mergeableList: [false] },
      arrange: (ctx, _pr, story) => holdStory(ctx, story),
      directive: HOLDS_STORY,
      nextPhase: 'gate',
    },
    {
      name: 'needs human on the story, with a PR of an outsider',
      arrange: (ctx, pr, story) => {
        holdStory(ctx, story);
        ctx.gh.store.issueMap.get(pr).user.login = OUTSIDER_LOGIN;
      },
      directive: /^AFK-NEXT: stop PR #\d+: the author gate failed$/,
      nextPhase: 'gate',
    },
    { name: 'a red CI', pull: { green: false }, directive: RAN_FIX, nextPhase: 'fix' },
    { name: 'a pending CI', pull: { green: null }, directive: WAITS, nextPhase: 'gate' },
    {
      name: 'a changes verdict',
      pull: { verdict: 'changes', mustfix: 1 },
      directive: RAN_FIX,
      nextPhase: 'fix',
    },
    {
      name: 'a head pushed after the verdict',
      arrange: (ctx, pr) => setHeadWithGreenCi(ctx, pr, NEXT_SHA),
      directive: WAITS,
      nextPhase: 'gate',
    },
    {
      name: 'an open review thread of the human',
      arrange: (ctx, pr) => ctx.gh.seedReviewThread({ number: pr }),
      directive: RAN_FIX,
      nextPhase: 'fix',
    },
    {
      name: 'a comment of the human on the pull request after the pass',
      arrange: (ctx, pr) => ctx.gh.seedComment({ number: pr, body: 'Also guard tabs.' }),
      directive: WAITS,
      nextPhase: 'gate',
    },
    {
      name: 'a review summary of the human after the pass',
      arrange: (ctx, pr) => ctx.gh.seedReview({ number: pr, body: 'Also guard tabs.' }),
      directive: WAITS,
      nextPhase: 'gate',
    },
  ];

  it.each(BLOCKED_CASE_LIST.flatMap(createPhaseCaseList))(
    'does not merge from $phase on $name',
    async ({ phase, pull, arrange, ...expected }) => {
      const harness = createAutoMergeHarness({ stopAfterPauseMs: 1 });
      const story = seedHeldStory(harness.ctx, { phase });
      const pr = seedStoryPull(harness.ctx, story, pull);

      arrange?.(harness.ctx, pr, story);
      await harness.run();

      expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');
      expect(await getIssueState(harness.ctx, story)).toBe('open');
      expect(harness.logList().at(-1).directive).toMatch(expected.directive);
      expect(listStatusMarkerList(harness.ctx, story).at(-1).phase).toBe(expected.nextPhase);
    },
  );

  it('merges a risky path with a valid approved, without a model or a notice', async () => {
    const harness = createAutoMergeHarness({ stopAfterPauseMs: 1 });
    const story = seedHeldStory(harness.ctx, { phase: 'gate' });
    const pr = seedStoryPull(harness.ctx, story);

    touchRiskyPath(harness.ctx, pr);
    harness.ctx.gh.seedLabel({ number: pr, labelName: 'approved' });
    await harness.run();

    expect(harness.logList().map(({ phase, directive }) => [phase, directive])).toEqual([
      ['gate', 'AFK-NEXT: continue'],
      ['merge', 'AFK-NEXT: continue'],
      [null, 'AFK-NEXT: idle'],
    ]);
    expect(harness.logList()[1].merge).toMatchObject({ pr, mergedBy: 'runner', released: true });
    expect(harness.claudeCallList()).toEqual([]);
    expect(harness.deps.notify).not.toHaveBeenCalled();
  });

  it('leaves a held story alone after one notice, and merges once the label is removed', async () => {
    const { harness, story } = createPullScene(
      createAutoMergeHarness({ stopAfterPauseMs: 4 * HUMAN_PAUSE_MS }),
      { phase: 'gate' },
    );

    await holdStoryAfterFirstTick(harness, story);

    expect(harness.logList().map(({ phase, directive }) => [phase, directive])).toEqual([
      ['gate', 'AFK-NEXT: continue'],
      ['merge', 'AFK-NEXT: continue'],
      ['gate', IS_HELD_DIRECTIVE],
      ['gate', IS_HELD_DIRECTIVE],
      ['gate', IS_HELD_DIRECTIVE],
      ['gate', IS_HELD_DIRECTIVE],
    ]);
    expect(harness.deps.notify).toHaveBeenCalledOnce();
    expect(harness.claudeCallList()).toEqual([]);
    expect(listStatusMarkerList(harness.ctx, story).map(({ phase }) => phase)).toEqual([
      'gate',
      'merge',
      'gate',
    ]);
    expect(harness.ctx.gh.getLabelNameList(story)).toContain('needs human');
    expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');

    await resumeStory(harness, story);

    expect(harness.logList().at(-1)).toMatchObject({
      phase: 'merge',
      merge: { mergedBy: 'runner', released: true },
    });
  });

  it('does not merge when the labels of the story cannot be read', async () => {
    const harness = createAutoMergeHarness();
    const { ctx } = harness;
    const story = seedHeldStory(ctx, { phase: 'merge' });

    seedStoryPull(ctx, story);
    ctx.gh.getIssue = async () => {
      throw new GhError({ argList: ['api'], exitCode: 1, stderr: 'gh: HTTP 502' });
    };
    await harness.run({ once: true });

    expect(harness.logList()[0].broken).toMatch(/HTTP 502/);
    expect(listWriteCallList(ctx)).not.toContain('mergePull');
  });

  it('plans the merge in a dry run and writes nothing', async () => {
    const harness = createAutoMergeHarness({ dryRun: true });
    const story = seedHeldStory(harness.ctx, { phase: 'merge' });
    const pr = seedStoryPull(harness.ctx, story);
    const { output } = await runMain(
      (list) => main(list, () => harness.deps),
      ['team-lead', '--dry-run'],
    );

    expect(output.plannedCallList).toContainEqual({
      call: 'mergePull',
      argList: [pr, HEAD_SHA],
    });
    expect(harness.ctx.gh.store.writeList).toEqual([]);
  });

  it('does not merge a head that moved after the gates passed, and reads the gates again', async () => {
    const { harness, story, pr } = createPullScene(createAutoMergeHarness(), { phase: 'merge' });

    moveHeadBeforeMerge(harness.ctx, pr);
    await harness.run({ once: true });
    await harness.run({ once: true });

    const [refused, retried] = harness.logList();

    expect(refused.broken).toMatch(/head commit does not match/);
    expect(retried).toMatchObject({
      directive: 'AFK-NEXT: continue',
      gates: { headSha: NEXT_SHA, result: 'pending' },
    });
    expect(listStatusMarkerList(harness.ctx, story).at(-1).phase).toBe('gate');
    expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');
    expect(await getIssueState(harness.ctx, story)).toBe('open');
  });
});

describe('runLoop: auto-merge applies to story issues only', () => {
  it('keeps the PR of an item without the label "story" for the human', async () => {
    const harness = createHarness({ config: createTestConfig({ autoMerge: true }) });
    const bug = harness.ctx.gh.seedIssue({ labelList: ['bug'] });

    seedClaim(harness.ctx, { number: bug });
    harness.ctx.gh.seedComment({
      number: bug,
      body: withMarker({ role: 'team-lead', agent: 'team-lead-1', kind: 'status', phase: 'merge' }),
    });
    harness.ctx.clock.advanceMinutes(1);
    seedStoryPull(harness.ctx, bug);
    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toMatch(/ready for a human merge$/);
    expect(listWriteCallList(harness.ctx)).not.toContain('mergePull');
  });
});

const PM_AGENT = 'product-manager-1';

const seedConcept = (ctx, phase) => {
  const number = ctx.gh.seedIssue({ labelList: ['idea', 'in discovery'] });
  const marker = { role: 'product-manager', agent: PM_AGENT };

  ctx.gh.seedComment({
    number,
    body: withMarker({ ...marker, kind: 'claim', at: ctx.clock.now().toISOString() }),
  });
  ctx.gh.seedLabel({ number, labelName: 'in progress' });
  ctx.gh.seedComment({ number, body: withMarker({ ...marker, kind: 'status', phase }) });
  ctx.clock.advanceMinutes(1);

  return number;
};

const seedPrdVerdict = (ctx, pr) =>
  ctx.gh.seedComment({
    number: pr,
    body: withMarker({
      role: 'prd-reviewer',
      agent: 'prd-reviewer-1',
      kind: 'review',
      sha: HEAD_SHA,
      verdict: 'pass',
      mustfix: 0,
    }),
  });

const seedGreenChecks = (ctx) => {
  ctx.gh.store.requiredCheckList = ['ci-ok'];
  ctx.gh.store.checkRunMap.set(HEAD_SHA, [
    { name: 'ci-ok', status: 'completed', conclusion: 'success' },
  ]);
};

const seedPrdReview = (ctx, { pr, isApproved }) => {
  ctx.clock.advanceMinutes(1);
  seedPrdVerdict(ctx, pr);

  if (isApproved) {
    ctx.gh.seedLabel({ number: pr, labelName: 'approved' });
  }

  ctx.clock.advanceMinutes(1);
};

const createPrdScene = ({
  phase = 'gate',
  labelList = ['PRD'],
  isApproved = true,
  fileMap = createPrdFileMap(),
} = {}) => {
  const harness = createAutoMergeHarness({ role: 'product-manager' });
  const { ctx } = harness;
  const concept = seedConcept(ctx, phase);

  seedPrdFiles(ctx.gh, { headSha: HEAD_SHA, fileMap });
  seedGreenChecks(ctx);

  const pr = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headRef: `TOOLS-${concept}/prd`,
    headPushedAt: ctx.clock.now().toISOString(),
    fileNameList: listPrdFileNames(fileMap),
    labelList,
  });

  seedPrdReview(ctx, { pr, isApproved });

  return { harness, ctx, concept, pr };
};

const listStoryIssueList = (ctx) => ctx.gh.listIssues({ labelList: ['story'] });

describe('runLoop: a PRD merges only as a PRD (#363)', () => {
  it('waits for the approved of a human, also outside the risky paths', async () => {
    const { harness, ctx } = createPrdScene({ isApproved: false });

    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toMatch(WAITS_ON_HUMAN);
    expect(listWriteCallList(ctx)).not.toContain('mergePull');
  });

  it('moves to merge without a model once every gate passes', async () => {
    const { harness, ctx, concept } = createPrdScene();

    await harness.run({ once: true });

    expect(harness.claudeCallList()).toEqual([]);
    expect(listStatusMarkerList(ctx, concept).at(-1)).toMatchObject({ phase: 'merge' });
  });

  it.each(['gate', 'merge'])(
    'gives a pull request without the label PRD to a human in the phase %s',
    async (phase) => {
      const { harness, ctx, concept, pr } = createPrdScene({ phase, labelList: [] });

      await harness.run({ once: true });

      expect(harness.logList()[0].directive).toBe(
        `AFK-NEXT: human #${concept}: PR #${pr} has no label "PRD", so it cannot merge as a PRD`,
      );
      expect(ctx.gh.getLabelNameList(concept)).toContain('needs human');
      expect(ctx.gh.getLabelNameList(concept)).not.toContain('in progress');
      expect(listWriteCallList(ctx)).not.toContain('mergePull');
    },
  );

  it('does not merge a PRD with a wrong format', async () => {
    const { harness, ctx } = createPrdScene({
      phase: 'merge',
      fileMap: createPrdFileMap({ 'prd.md': '# Title' }),
    });

    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toContain('needs the section "## Problem"');
    expect(listWriteCallList(ctx)).not.toContain('mergePull');
  });
});

describe('runLoop: the stories of a merged PRD (#363)', () => {
  it('merges, creates the stories, then closes the concept and releases the claim', async () => {
    const { harness, ctx, concept, pr } = createPrdScene({ phase: 'merge' });

    await harness.run({ once: true });

    const storyList = await listStoryIssueList(ctx);
    const callList = listWriteCallList(ctx);

    expect(storyList).toHaveLength(2);
    expect(callList.indexOf('mergePull')).toBeLessThan(callList.indexOf('createIssue'));
    expect(callList.lastIndexOf('createIssue')).toBeLessThan(callList.indexOf('closeIssue'));
    expect(await getIssueState(ctx, concept)).toBe('closed');
    expect(ctx.gh.getLabelNameList(concept)).not.toContain('in progress');
    expect(harness.logList()[0]).toMatchObject({
      costUsd: 0,
      merge: { pr, mergedBy: 'runner', storyList: storyList.map(({ number }) => ({ number })) },
    });
  });

  it('creates the stories after a human merged the PRD and GitHub closed the concept', async () => {
    const { harness, ctx, concept, pr } = createPrdScene();

    closePullWithStory(ctx, { story: concept, pr });
    await harness.run({ once: true });

    expect(await listStoryIssueList(ctx)).toHaveLength(2);
    expect(harness.logList()[0].merge).toMatchObject({ pr, mergedBy: 'human' });
  });

  it('creates the missing stories in the next tick when GitHub fails between two of them', async () => {
    const { harness, ctx, concept } = createPrdScene({ phase: 'merge' });

    failSecondIssue(ctx.gh);

    await harness.run({ once: true });

    const stateAfterFailure = await getIssueState(ctx, concept);

    await harness.run({ once: true });

    expect(stateAfterFailure).toBe('open');
    expect(await listStoryIssueList(ctx)).toHaveLength(2);
    expect(await getIssueState(ctx, concept)).toBe('closed');
  });

  it('asks a human when a human merged a PRD that no story can be made from', async () => {
    const { harness, ctx, concept, pr } = createPrdScene({
      fileMap: createPrdFileMap({ 'prd.md': '# Title' }),
    });

    ctx.gh.closePull(pr);
    await harness.run({ once: true });

    expect(harness.logList()[0].directive).toContain('no stories were created');
    expect(ctx.gh.getLabelNameList(concept)).toContain('needs human');
    expect(await listStoryIssueList(ctx)).toEqual([]);
  });
});

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { CHECK_STATUS, checkIsHit, GRADE, gradeCase, SUITE } from './eval-suite.mjs';
import { main, RUN_RESERVE_USD, STOP_REASON } from './evals.mjs';

const MODEL = 'claude-opus-5-6';
const EVALS_PATH = 'docs/evals';
const RUN_DIR = join(EVALS_PATH, 'code-reviewer', 'runs');
const SKILL_PATH = '.claude/skills/afk-code-reviewer/SKILL.md';
const PREAMBLE_PATH = '.claude/skills/afk-preamble/SKILL.md';
const CASES_PATH = join(EVALS_PATH, 'code-reviewer', 'cases.json');
const PATCH_PATH = join(EVALS_PATH, 'code-reviewer', 'patches', 'cut.patch');
const DEFECT_SHA = 'a'.repeat(40);
const CLEAN_SHA = 'b'.repeat(40);
const PATCHED_SHA = 'c'.repeat(40);
const SKILL_SHA = 'd'.repeat(40);
const CODE_PATH = 'src/full-name.ts';

const DEFECT_CASE = {
  id: 'defect',
  pr: 11,
  sha: DEFECT_SHA,
  isSmoke: true,
  expected: { verdict: 'changes', findingList: [{ path: CODE_PATH, pattern: 'trim' }] },
};
const CLEAN_CASE = {
  id: 'clean',
  pr: 12,
  sha: CLEAN_SHA,
  isSmoke: true,
  expected: { verdict: 'pass' },
};
const PATCHED_CASE = {
  id: 'patched',
  pr: 13,
  sha: CLEAN_SHA,
  patch: 'patches/cut.patch',
  expected: { verdict: 'changes', findingList: [{ itemList: ['B2'], statusList: ['missing'] }] },
};
const DONE_ITEM = { id: 'B1', status: 'done', evidenceList: [`${CODE_PATH}:1`] };

const FOUND = {
  verdict: 'changes',
  review: {
    itemList: [DONE_ITEM],
    mustFixList: [{ location: `${CODE_PATH}:6`, title: 'Lost trim().', detail: 'It regresses.' }],
  },
};
const OTHER_REASON = {
  verdict: 'changes',
  review: {
    itemList: [DONE_ITEM],
    mustFixList: [{ location: `${CODE_PATH}:6`, title: 'Bad name.', detail: 'Rename it.' }],
  },
};
const FOUND_ELSEWHERE = {
  verdict: 'changes',
  review: {
    itemList: [DONE_ITEM],
    mustFixList: [{ location: 'src/other.ts:6', title: 'Lost trim().', detail: 'It regresses.' }],
  },
};
const FOUND_IN_DETAIL = {
  verdict: 'changes',
  review: {
    itemList: [DONE_ITEM],
    mustFixList: [{ location: `${CODE_PATH}:6`, title: 'A regression.', detail: 'Lost trim().' }],
  },
};
const PASSED = { verdict: 'pass', review: { itemList: [DONE_ITEM], mustFixList: [] } };
const ITEM_MISSING = {
  verdict: 'changes',
  review: { itemList: [{ id: 'B2', status: 'missing', note: 'Not there.' }], mustFixList: [] },
};

const createDefectCase = (finding) => ({
  ...DEFECT_CASE,
  expected: { verdict: 'changes', findingList: [finding] },
});

const REPLAY_PATTERN = / --replay (?<pr>\d+) /;

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const writeText = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

const createRoot = (caseList) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-evals-'));

  rootList.push(root);
  writeText(join(root, SKILL_PATH), 'the skill\n');
  writeText(join(root, PREAMBLE_PATH), 'the preamble\n');
  writeText(join(root, CASES_PATH), JSON.stringify({ caseList }));
  writeText(join(root, PATCH_PATH), 'the patch\n');

  return root;
};

const succeed = (stdout = '') => ({ exitCode: 0, stdout, stderr: '', timedOut: false });

const createClaudeResult = ({ costUsd = 1, isError = false } = {}) =>
  succeed(
    JSON.stringify({
      subtype: isError ? 'error_during_execution' : 'success',
      is_error: isError,
      result: 'AFK-NEXT: idle',
      total_cost_usd: costUsd,
      duration_ms: 60_000,
      session_id: 'session-1',
    }),
  );

// `git` as far as the replay uses it: worktrees are directories, commits are fixed answers.
const createFakeGit = ({ root, skillText }) => {
  const answerByCommand = {
    'rev-parse': ([, option]) => (option === '--verify' ? `${SKILL_SHA}\n` : '/git-dir\n'),
    'ls-tree': () => `${SKILL_PATH}\n${PREAMBLE_PATH}\n`,
    'ls-files': () => `${CASES_PATH}\n`,
    show: ([, target]) =>
      target.endsWith(SKILL_PATH) ? skillText : readFileSync(join(root, PREAMBLE_PATH), 'utf8'),
    log: () =>
      'Author\nauthor@example.com\n2026-12-24T10:00:00+02:00\nparent-sha\nfix: a thing\n\n',
    'write-tree': () => 'tree-sha\n',
    'commit-tree': () => `${PATCHED_SHA}\n`,
  };

  return ({ argList }) => {
    const [command, action, , path] = argList;

    if (command === 'worktree' && action === 'add') {
      cpSync(join(root, EVALS_PATH), join(path, EVALS_PATH), { recursive: true });
    }

    if (command === 'worktree' && action === 'remove') {
      rmSync(path, { recursive: true, force: true });
    }

    return succeed(answerByCommand[command]?.(argList) ?? '');
  };
};

/*
 * `answerMap`: the answers of the reviewer per pull request, one per run; the last one repeats.
 * An answer is a review with the verdict that `afk:criteria` computes, or a `processResult`.
 */
const createFakeReviewer = ({ answerMap, seenList }) => {
  const state = { answer: null, signal: null };

  const review = ({ argList, cwd }) => {
    const { pr } = REPLAY_PATTERN.exec(argList[1]).groups;
    const answerList = answerMap[pr];

    state.answer = answerList.length > 1 ? answerList.shift() : answerList[0];
    state.signal = state.answer.signal ?? null;
    seenList.push({ cwd, hasAnswers: existsSync(join(cwd, EVALS_PATH)) });

    if (state.answer.review !== undefined) {
      writeText(join(cwd, '.afk', `review-${pr}.json`), JSON.stringify(state.answer.review));
    }

    return state.answer.processResult ?? createClaudeResult(state.answer);
  };

  return {
    getStopSignal: () => state.signal,
    runClaude: (call) =>
      call.argList[0] === '--version' ? succeed('2.1.357 (Claude Code)\n') : review(call),
    runPnpm: ({ argList }) =>
      argList.includes('afk:criteria')
        ? (state.answer.criteriaResult ??
          succeed(JSON.stringify({ ok: true, verdict: state.answer.verdict })))
        : succeed(),
  };
};

const createDeps = ({ root, callList, runnerByCommand, getStopSignal }) => ({
  rootDir: root,
  mainRoot: root,
  evalsPath: EVALS_PATH,
  model: MODEL,
  runBudgetUsd: 5,
  runProcess: async (call) => {
    callList.push(call);

    return runnerByCommand[call.command](call);
  },
  getWorktreePath: (runNumber) => join(root, 'worktrees', `replay-${runNumber}`),
  removeDir: (path) => rmSync(path, { recursive: true, force: true }),
  listenForStopSignal: () => getStopSignal,
  writeProgress: () => {},
  now: () => new Date('2026-12-25T10:00:00.000Z'),
});

const listDir = (path) => (existsSync(path) ? readdirSync(path) : []);

const createReaders = ({ root, callList }) => {
  const listCalls = (name) => callList.filter(({ command }) => command === name);

  return {
    listReplays: () => listCalls('claude').filter(({ argList }) => argList[0] !== '--version'),
    listGit: (name) => listCalls('git').filter(({ argList }) => argList[0] === name),
    listAddedWorktrees: () =>
      listCalls('git').filter(({ argList }) => argList[0] === 'worktree' && argList[1] === 'add'),
    listRecords: () =>
      listDir(join(root, RUN_DIR)).map((name) =>
        JSON.parse(readFileSync(join(root, RUN_DIR, name), 'utf8')),
      ),
    listWorktrees: () => listDir(join(root, 'worktrees')),
  };
};

const createHarness = ({
  caseList = [DEFECT_CASE, CLEAN_CASE, PATCHED_CASE],
  answerMap = {},
  skillText = 'the skill\n',
} = {}) => {
  const root = createRoot(caseList);
  const callList = [];
  const seenList = [];
  const { getStopSignal, runClaude, runPnpm } = createFakeReviewer({
    answerMap: { 11: [FOUND], 12: [PASSED], 13: [ITEM_MISSING], ...answerMap },
    seenList,
  });
  const runnerByCommand = {
    git: createFakeGit({ root, skillText }),
    claude: runClaude,
    pnpm: runPnpm,
  };
  const deps = createDeps({ root, callList, runnerByCommand, getStopSignal });

  return {
    root,
    deps,
    callList,
    seenList,
    run: (...argList) => runMain((list) => main(list, () => deps), ['run', ...argList]),
    check: (overrideMap = {}) =>
      runMain((list) => main(list, () => ({ ...deps, ...overrideMap })), ['check']),
    ...createReaders({ root, callList }),
  };
};

const expectNotRun = async (harness, overrideMap) => {
  const { output, exitCode } = await harness.check(overrideMap);

  expect(output.status).toBe(CHECK_STATUS.NOT_RUN);
  expect(exitCode).toBe(EXIT_CODE.FAILURE);
};

const createRunList = (text) => [...text].map((letter) => ({ isHit: letter === 'h' }));

describe('afk:evals run: the replay (behaviour 1)', () => {
  it('replays every case with the arguments and the environment of a tick', async () => {
    const harness = createHarness();
    const { output, exitCode } = await harness.run('--max-cost-usd', '30');

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.gradeList.map(({ id, grade }) => [id, grade])).toEqual([
      ['defect', GRADE.GREEN],
      ['clean', GRADE.GREEN],
      ['patched', GRADE.GREEN],
    ]);

    const [{ argList, env }] = harness.listReplays();

    expect(argList.slice(0, 2)).toEqual([
      '-p',
      `/afk-code-reviewer code-reviewer-1 --replay 11 ${DEFECT_SHA}`,
    ]);
    expect(argList).toEqual(
      expect.arrayContaining(['--setting-sources', 'project', '--strict-mcp-config', MODEL]),
    );
    expect(env).toMatchObject({
      ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    });
  });

  it('gives each run a new worktree at origin/main without the answers, and removes it', async () => {
    const harness = createHarness();

    await harness.run('--case', 'defect');

    expect(harness.listAddedWorktrees()).toHaveLength(3);
    expect(harness.listGit('worktree')[0].argList.at(-1)).toBe('origin/main');
    expect(new Set(harness.seenList.map(({ cwd }) => cwd)).size).toBe(3);
    expect(harness.seenList.every(({ hasAnswers }) => !hasAnswers)).toBe(true);
    expect(harness.listGit('update-index')[0].argList).toContain('--skip-worktree');
    expect(harness.listWorktrees()).toEqual([]);
  });

  it('removes the worktree after a failure too', async () => {
    const harness = createHarness();
    const { runProcess } = harness.deps;

    harness.deps.runProcess = async (call) =>
      call.command === 'pnpm'
        ? { exitCode: 1, stdout: '', stderr: 'no network', timedOut: false }
        : runProcess(call);

    const { output, exitCode } = await harness.run('--case', 'defect');

    expect(exitCode).toBe(EXIT_CODE.PENDING);
    expect(output.stopReason).toBe(STOP_REASON.FAILED);
    expect(harness.listReplays()).toEqual([]);
    expect(harness.listAddedWorktrees()).toHaveLength(2);
    expect(harness.listWorktrees()).toEqual([]);
  });

  it('posts nothing', async () => {
    const harness = createHarness();

    await harness.run('--max-cost-usd', '30');

    expect(harness.callList.some(({ command }) => command === 'gh')).toBe(false);
    expect(harness.callList.some(({ argList }) => argList.includes('afk:comment'))).toBe(false);
    expect(harness.listGit('push')).toEqual([]);
  });

  it('runs one case by its id and refuses an unknown one before it pays', async () => {
    const harness = createHarness();
    const { output } = await harness.run('--case', 'clean');

    expect(output.gradeList).toEqual([{ id: 'clean', grade: 'green', hitCount: 3, runCount: 3 }]);

    const refused = await harness.run('--case', 'nothing');

    expect(refused.exitCode).toBe(EXIT_CODE.USAGE);
    expect(harness.listReplays()).toHaveLength(3);
  });

  it('takes the skill from --skill-ref, and origin/main without it', async () => {
    const harness = createHarness();

    await harness.run('--case', 'clean', '--skill-ref', 'some-branch');
    await harness.run('--case', 'clean');

    expect(
      harness
        .listGit('rev-parse')
        .filter(({ argList }) => argList[1] === '--verify')
        .map(({ argList }) => argList[2]),
    ).toEqual(['some-branch^{commit}', 'origin/main^{commit}']);
    expect(harness.listGit('restore')[0].argList).toEqual([
      'restore',
      `--source=${SKILL_SHA}`,
      '--worktree',
      '--',
      '.claude/skills/afk-code-reviewer',
      '.claude/skills/afk-preamble',
    ]);
  });

  it('replays a patched case as a commit with the message and the author of the original', async () => {
    const harness = createHarness();

    await harness.run('--case', 'patched');

    const [{ argList, env }] = harness.listGit('commit-tree');

    expect(argList).toEqual(['commit-tree', 'tree-sha', '-p', 'parent-sha', '-m', 'fix: a thing']);
    expect(env).toMatchObject({
      GIT_AUTHOR_NAME: 'Author',
      GIT_COMMITTER_DATE: '2026-12-24T10:00:00+02:00',
    });
    expect(harness.listReplays()[0].argList[1]).toContain(`--replay 13 ${PATCHED_SHA}`);
  });
});

describe('the grade of one run (behaviour 2)', () => {
  const [finding] = DEFECT_CASE.expected.findingList;

  it.each([
    ['the expected finding', DEFECT_CASE.expected, FOUND, true],
    ['changes for another reason', DEFECT_CASE.expected, OTHER_REASON, false],
    ['the expected words about another file', DEFECT_CASE.expected, FOUND_ELSEWHERE, false],
    ['the expected words in the detail only', DEFECT_CASE.expected, FOUND_IN_DETAIL, true],
    ['a pass of a defect', DEFECT_CASE.expected, PASSED, false],
    ['a pass of a clean commit', CLEAN_CASE.expected, PASSED, true],
    ['a finding in a clean commit', CLEAN_CASE.expected, FOUND, false],
    ['the expected item', PATCHED_CASE.expected, ITEM_MISSING, true],
    [
      'the expected item when any blocking status will do',
      { verdict: 'changes', findingList: [{ itemList: ['B2'] }] },
      ITEM_MISSING,
      true,
    ],
    [
      'another item than the expected one',
      { verdict: 'changes', findingList: [{ itemList: ['B3'] }] },
      ITEM_MISSING,
      false,
    ],
    [
      'the file in the evidence of a blocking item',
      { verdict: 'changes', findingList: [finding] },
      {
        verdict: 'changes',
        review: {
          itemList: [
            { id: 'B1', status: 'partial', note: 'The trim is gone.', evidenceList: [CODE_PATH] },
          ],
          mustFixList: [],
        },
      },
      true,
    ],
    [
      'the expected item with another status',
      PATCHED_CASE.expected,
      { ...ITEM_MISSING, review: { itemList: [{ id: 'B2', status: 'unclear' }], mustFixList: [] } },
      false,
    ],
    [
      'the finding in the note of a blocking item',
      { verdict: 'changes', findingList: [finding] },
      {
        verdict: 'changes',
        review: {
          itemList: [{ id: 'B1', status: 'partial', note: 'full-name.ts:6 lost its trim' }],
          mustFixList: [],
        },
      },
      true,
    ],
    [
      'the finding in the note of an item that is done',
      { verdict: 'changes', findingList: [finding] },
      {
        verdict: 'changes',
        review: {
          itemList: [{ id: 'B1', status: 'done', note: 'full-name.ts:6 keeps its trim' }],
          mustFixList: [],
        },
      },
      false,
    ],
  ])('%s', (...[, expected, { verdict, review }, isHit]) => {
    expect(checkIsHit({ expected, verdict, review })).toBe(isHit);
  });

  it('takes the verdict of afk:criteria, not the prose of the answer', async () => {
    const harness = createHarness({ answerMap: { 12: [{ ...PASSED, verdict: 'changes' }] } });
    const { output } = await harness.run('--case', 'clean');

    expect(output.gradeList).toEqual([{ id: 'clean', grade: 'red', hitCount: 0, runCount: 3 }]);
  });

  it.each([
    ['no review file', { verdict: 'changes' }, 'the replay wrote no review file that can be read'],
    [
      'a review file that the script refuses',
      {
        ...FOUND,
        criteriaResult: {
          exitCode: EXIT_CODE.USAGE,
          stdout: JSON.stringify({ ok: false, error: { message: 'B1: has no status' } }),
          stderr: '',
        },
      },
      'B1: has no status',
    ],
  ])('counts %s as a miss and says why', async (_name, answer, problem) => {
    const harness = createHarness({ answerMap: { 11: [answer] } });
    const { output, exitCode } = await harness.run('--case', 'defect');

    expect(exitCode).toBe(EXIT_CODE.FAILURE);
    expect(output.gradeList).toEqual([{ id: 'defect', grade: 'red', hitCount: 0, runCount: 3 }]);
    expect(harness.listRecords()[0].caseList[0].runList[0].problem).toBe(problem);
  });
});

describe('the grade of a case (behaviours 3 and 4)', () => {
  it.each([
    ['full', 'defect', '', null],
    ['full', 'defect', 'hh', null],
    ['full', 'defect', 'hhm', 'green'],
    ['full', 'defect', 'hmm', 'red'],
    ['full', 'clean', 'hhh', 'green'],
    ['full', 'clean', 'hhm', null],
    ['full', 'clean', 'hhmhh', null],
    ['full', 'clean', 'hhmhhh', 'green'],
    ['full', 'clean', 'hhmm', 'red'],
    ['full', 'clean', 'hmm', 'red'],
    ['smoke', 'defect', 'h', 'green'],
    ['smoke', 'defect', 'm', null],
    ['smoke', 'defect', 'mh', null],
    ['smoke', 'defect', 'mhh', 'green'],
    ['smoke', 'defect', 'mm', 'red'],
    ['smoke', 'clean', 'mhh', 'green'],
    ['smoke', 'clean', 'mhm', 'red'],
  ])('%s, %s, runs "%s": %s', (...[suite, kind, runText, grade]) => {
    const { expected } = kind === 'clean' ? CLEAN_CASE : DEFECT_CASE;

    expect(gradeCase({ suite, expected, runList: createRunList(runText) })).toBe(grade);
  });

  it('does three more runs of a clean case after exactly one miss', async () => {
    const harness = createHarness({ answerMap: { 12: [FOUND, PASSED] } });
    const { output } = await harness.run('--case', 'clean');

    expect(output.gradeList).toEqual([{ id: 'clean', grade: 'green', hitCount: 5, runCount: 6 }]);
  });

  it('runs each smoke case once and repeats only a failed one', async () => {
    const harness = createHarness({ answerMap: { 11: [OTHER_REASON, FOUND] } });
    const { output, exitCode } = await harness.run('--smoke');

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.gradeList).toEqual([
      { id: 'defect', grade: 'green', hitCount: 2, runCount: 3 },
      { id: 'clean', grade: 'green', hitCount: 1, runCount: 1 },
    ]);
  });
});

describe('the record (behaviour 5)', () => {
  it('holds the hash, the model, the CLI version and each run', async () => {
    const harness = createHarness();

    await harness.run('--smoke');

    const [record, ...restList] = harness.listRecords();

    expect(restList).toEqual([]);
    expect(record).toMatchObject({
      suite: SUITE.SMOKE,
      hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      model: MODEL,
      cliVersion: '2.1.357 (Claude Code)',
      skillRef: 'origin/main',
      stopReason: null,
      costUsd: 2,
    });
    expect(record.caseList[0].runList).toEqual([
      {
        verdict: 'changes',
        isHit: true,
        blockingList: [`${CODE_PATH}:6 Lost trim().`],
        sha: DEFECT_SHA,
        costUsd: 1,
        durationMs: 60_000,
        sessionId: 'session-1',
      },
    ]);
  });
});

describe('afk:evals check (behaviour 6)', () => {
  it('is green after a green run, without a process', async () => {
    const harness = createHarness();

    await harness.run('--smoke');
    harness.callList.splice(0);

    const { output, exitCode } = await harness.check();

    expect(output.status).toBe(CHECK_STATUS.GREEN);
    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(harness.callList).toEqual([]);
  });

  it('says NOT RUN without a record', async () => {
    await expectNotRun(createHarness());
  });

  it.each([SKILL_PATH, PREAMBLE_PATH, PATCH_PATH])(
    'says NOT RUN after a change of %s',
    async (path) => {
      const harness = createHarness();

      await harness.run('--smoke');
      writeFileSync(join(harness.root, path), 'changed\n');
      await expectNotRun(harness);
    },
  );

  it('says NOT RUN after a change of the cases', async () => {
    const harness = createHarness();

    await harness.run('--smoke');
    writeText(join(harness.root, CASES_PATH), JSON.stringify({ caseList: [DEFECT_CASE] }));
    await expectNotRun(harness);
  });

  it('says NOT RUN for another model', async () => {
    const harness = createHarness();

    await harness.run('--smoke');
    await expectNotRun(harness, { model: 'claude-sonnet-5-6' });
  });

  it('says NOT RUN when the run took another skill', async () => {
    const harness = createHarness({ skillText: 'the skill of a branch\n' });

    await harness.run('--smoke', '--skill-ref', 'some-branch');
    await expectNotRun(harness);
  });

  it('does not count a run of chosen cases', async () => {
    const harness = createHarness();

    await harness.run(
      ...['defect', 'clean', 'patched'].flatMap((id) => ['--case', id]),
      '--max-cost-usd',
      '30',
    );

    expect(harness.listRecords()[0].caseList.map(({ grade }) => grade)).toEqual([
      GRADE.GREEN,
      GRADE.GREEN,
      GRADE.GREEN,
    ]);
    await expectNotRun(harness);
  });
});

describe('afk:evals check with a record that is not green, or without one (behaviour 6)', () => {
  it('says RED for a red record, also after a later green one', async () => {
    const harness = createHarness({
      answerMap: { 11: [OTHER_REASON, OTHER_REASON, FOUND] },
    });

    await harness.run('--smoke');
    harness.deps.now = () => new Date('2026-12-25T11:00:00.000Z');
    await harness.run('--smoke');

    const { output, exitCode } = await harness.check();

    expect(harness.listRecords()).toHaveLength(2);
    expect(output.status).toBe(CHECK_STATUS.RED);
    expect(output.message).toContain('defect is red');
    expect(exitCode).toBe(EXIT_CODE.FAILURE);
  });

  it('does not believe the grade that a record states', async () => {
    const harness = createHarness({ answerMap: { 11: [OTHER_REASON] } });

    await harness.run('--smoke');

    const [name] = readdirSync(join(harness.root, RUN_DIR));
    const path = join(harness.root, RUN_DIR, name);

    writeFileSync(path, readFileSync(path, 'utf8').replaceAll('"red"', '"green"'));

    const { output } = await harness.check();

    expect(output.status).toBe(CHECK_STATUS.RED);
  });

  it('passes and says so without an evals path', async () => {
    const { output, exitCode } = await createHarness().check({ evalsPath: undefined });

    expect(output.status).toBe(CHECK_STATUS.NOT_CONFIGURED);
    expect(exitCode).toBe(EXIT_CODE.OK);
  });

  it.each([
    ['a short commit', [{ ...DEFECT_CASE, sha: 'abc' }]],
    ['a defect without a finding', [{ ...DEFECT_CASE, expected: { verdict: 'changes' } }]],
    [
      'an empty list of findings',
      [{ ...DEFECT_CASE, expected: { verdict: 'changes', findingList: [] } }],
    ],
    ['a finding without a pattern', [createDefectCase({ path: CODE_PATH })]],
    ['a finding with an empty pattern', [createDefectCase({ path: CODE_PATH, pattern: '' })]],
    ['a finding with a broken pattern', [createDefectCase({ path: CODE_PATH, pattern: '(' })]],
    ['a finding without a path', [createDefectCase({ pattern: 'trim' })]],
    ['a finding with an empty path', [createDefectCase({ path: '', pattern: 'trim' })]],
    ['a finding with no item', [createDefectCase({ itemList: [] })]],
    ['a finding with an item that is no text', [createDefectCase({ itemList: [2] })]],
    [
      'a good finding next to a bad one',
      [
        {
          ...DEFECT_CASE,
          expected: {
            verdict: 'changes',
            findingList: [{ path: CODE_PATH, pattern: 'trim' }, { path: CODE_PATH }],
          },
        },
      ],
    ],
    ['an unknown verdict', [{ ...DEFECT_CASE, expected: { verdict: 'maybe' } }]],
    ['an id that is not kebab-case', [{ ...DEFECT_CASE, id: 'My Case' }]],
    ['a pull request that is no number', [{ ...DEFECT_CASE, pr: '11' }]],
    ['no case', []],
    ['the same id twice', [DEFECT_CASE, DEFECT_CASE]],
    ['no smoke case', [PATCHED_CASE]],
  ])('refuses a case list with %s', async (_name, caseList) => {
    const { output, exitCode } = await createHarness({ caseList }).check();

    expect(output.error.code).toBe('invalid-eval-cases');
    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});

describe('a file or a ref without what the suite needs', () => {
  it('refuses a case file without a caseList', async () => {
    const harness = createHarness();

    writeText(join(harness.root, CASES_PATH), '{}');

    const { output } = await harness.check();

    expect(output.error.code).toBe('invalid-eval-cases');
  });

  it('refuses a ref without the skill before it pays', async () => {
    const harness = createHarness();
    const { runProcess } = harness.deps;

    harness.deps.runProcess = async (call) =>
      call.argList[0] === 'ls-tree' ? succeed() : runProcess(call);

    const { output } = await harness.run('--smoke');

    expect(output.error.code).toBe('no-skill');
    expect(harness.listReplays()).toEqual([]);
  });
});

describe('the cost limit (behaviour 7)', () => {
  it('stops before a run that could go over it, and check calls the record NOT RUN', async () => {
    const harness = createHarness();
    const { output, exitCode } = await harness.run('--max-cost-usd', '4');

    expect(exitCode).toBe(EXIT_CODE.PENDING);
    expect(output).toMatchObject({ stopReason: STOP_REASON.MAX_COST, costUsd: 3 });

    const checked = await harness.check();

    expect(checked.output.status).toBe(CHECK_STATUS.NOT_RUN);
  });

  it('allows 8 USD by default', async () => {
    const harness = createHarness({ answerMap: { 11: [{ ...FOUND, costUsd: 3.5 }] } });
    const { output } = await harness.run();

    expect(output).toMatchObject({ stopReason: STOP_REASON.MAX_COST, costUsd: 7 });
  });

  it('gives a run no more than what is left', async () => {
    const harness = createHarness();

    await harness.run('--smoke', '--max-cost-usd', String(RUN_RESERVE_USD + 1));

    expect(
      harness.listReplays().map(({ argList }) => argList[argList.indexOf('--max-budget-usd') + 1]),
    ).toEqual([String(RUN_RESERVE_USD + 1), String(RUN_RESERVE_USD)]);
  });

  it('stops after a signal and keeps what was paid for', async () => {
    const harness = createHarness({ answerMap: { 11: [{ ...FOUND, signal: 'SIGINT' }] } });
    const { output, exitCode } = await harness.run('--smoke');

    expect(exitCode).toBe(EXIT_CODE.PENDING);
    expect(output).toMatchObject({ stopReason: STOP_REASON.SIGNAL, costUsd: 1 });
    expect(harness.listRecords()).toHaveLength(1);
    expect(harness.listWorktrees()).toEqual([]);
  });

  it.each([
    ['--smoke together with --case', ['run', '--smoke', '--case', 'defect'], {}],
    ['an option after check', ['check', '--smoke'], {}],
    ['an unknown command', ['walk'], {}],
    ['a second command', ['run', 'check'], {}],
    ['a run without an evals path', ['run', '--smoke'], { evalsPath: undefined }],
  ])('refuses %s before it pays', async (_name, argList, overrideMap) => {
    const { deps, listReplays } = createHarness();
    const { exitCode } = await runMain(
      (list) => main(list, () => ({ ...deps, ...overrideMap })),
      argList,
    );

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(listReplays()).toEqual([]);
  });

  it.each(['0', '-1', 'many'])('refuses --max-cost-usd %s', async (value) => {
    const { exitCode } = await createHarness().run(`--max-cost-usd=${value}`);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});

describe('a run that fails for a technical reason (behaviour 7)', () => {
  it('saves the record after every run, a failed one too', async () => {
    const harness = createHarness({
      answerMap: { 11: [{ processResult: createClaudeResult({ isError: true }) }, FOUND] },
    });
    const { runProcess } = harness.deps;
    const savedList = [];

    harness.deps.runProcess = async (call) => {
      if (call.command === 'claude' && call.argList[0] !== '--version') {
        savedList.push(harness.listRecords().map(({ costUsd }) => costUsd));
      }

      return runProcess(call);
    };

    await harness.run('--smoke');

    expect(savedList).toEqual([[], [1], [2]]);
  });

  it('counts a run without a result at its whole budget, and gives up after the second', async () => {
    const harness = createHarness({
      answerMap: {
        11: [{ processResult: { exitCode: 1, stdout: '', stderr: 'crashed', timedOut: false } }],
      },
    });
    const { output, exitCode } = await harness.run('--smoke', '--max-cost-usd', '20');

    expect(exitCode).toBe(EXIT_CODE.PENDING);
    expect(output).toMatchObject({ stopReason: STOP_REASON.FAILED, costUsd: 10 });
    expect(harness.listRecords()[0].failureList).toHaveLength(2);
  });

  it('counts a result that names no cost at its whole budget', async () => {
    const processResult = succeed(
      JSON.stringify({ subtype: 'success', is_error: false, result: 'AFK-NEXT: idle' }),
    );
    const harness = createHarness({ answerMap: { 11: [{ ...FOUND, processResult }] } });
    const { output } = await harness.run('--smoke');

    expect(output.costUsd).toBe(6);
  });

  it('does not take an answer from a run that timed out', async () => {
    const processResult = { ...createClaudeResult(), timedOut: true };
    const harness = createHarness({ answerMap: { 11: [{ ...FOUND, processResult }, FOUND] } });

    await harness.run('--smoke');

    expect(harness.listRecords()[0].failureList).toMatchObject([
      { id: 'defect', failure: 'timed out' },
    ]);
  });

  it('repeats a failed run once and does not count it as a miss', async () => {
    const harness = createHarness({
      answerMap: { 11: [{ processResult: createClaudeResult({ isError: true }) }, FOUND] },
    });
    const { output, exitCode } = await harness.run('--smoke');

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.gradeList[0]).toEqual({ id: 'defect', grade: 'green', hitCount: 1, runCount: 1 });
  });

  it('repeats a run whose afk:criteria check failed for a technical reason, without a miss', async () => {
    const criteriaResult = {
      exitCode: EXIT_CODE.FAILURE,
      stdout: JSON.stringify({ ok: false, error: { message: 'GitHub did not answer' } }),
      stderr: '',
    };
    const harness = createHarness({ answerMap: { 11: [{ ...FOUND, criteriaResult }, FOUND] } });
    const { output, exitCode } = await harness.run('--smoke');

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.gradeList[0]).toEqual({ id: 'defect', grade: 'green', hitCount: 1, runCount: 1 });
    expect(harness.listRecords()[0].failureList).toHaveLength(1);
    expect(JSON.stringify(harness.listRecords()[0].failureList)).toContain('GitHub did not answer');
  });
});

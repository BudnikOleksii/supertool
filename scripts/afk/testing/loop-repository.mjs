import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import process from 'node:process';
import { clearTimeout, setTimeout } from 'node:timers';

import { EXIT_CODE } from '../cli.mjs';
import { REPO_ROOT } from '../config.mjs';
import { TEST_CONFIG_PATH } from './fixtures.mjs';

// A role that runs a model with no item, so the fake `gh` has only empty lists to answer.
const LOOP_ROLE = 'researcher';
export const LOOP_AGENT = `${LOOP_ROLE}-1`;
export const PNPM_SOURCE = "mkdirSync('node_modules', { recursive: true });";

const TICK_BUDGET_USD = 3;
// Below the limit of the tests that use it, so that the failure of the loop is the one they show.
const LOOP_TIMEOUT_MS = 25_000;
const EXECUTABLE_MODE = 0o755;
const CONFIG_FILE_NAME = 'afk.config.json';
const COPIED_PATH_LIST = [join('scripts', 'afk'), join('scripts', 'ops')];
const SKIPPED_NAME_SET = new Set(['node_modules', '.turbo']);
// The log lines come first, one per line; the result is the indented JSON after them.
const RESULT_PATTERN = /^\{$[^]*/m;

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const readJsonLines = (path) => {
  const text = existsSync(path) ? readFileSync(path, 'utf8').trim() : '';

  return text === '' ? [] : text.split('\n').map((line) => JSON.parse(line));
};

// Variables of an outer git process (a hook) would point git at the wrong repository.
const createEnv = (binDir) => {
  const inheritedList = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'));

  return {
    ...Object.fromEntries(inheritedList),
    PATH: `${binDir}:${process.env.PATH}`,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
};

const createGitRunner =
  (env) =>
  (cwd, ...argList) => {
    const { status, stdout, stderr } = spawnSync('git', argList, { cwd, env, encoding: 'utf8' });

    if (status !== EXIT_CODE.OK) {
      throw new Error(`git ${argList.join(' ')}: ${stderr}`);
    }

    return stdout.trim();
  };

/*
 * Every fake command writes its call to one file and then runs its source. `result(text)` in the
 * source prints an answer of `claude`, and `originDir` is the repository behind `origin`.
 */
const createCommandWriter =
  ({ binDir, callPath, originDir }) =>
  (name, source) => {
    const path = join(binDir, name);
    const lineList = [
      `#!${process.execPath}`,
      "const { appendFileSync, mkdirSync } = require('node:fs');",
      `const originDir = ${JSON.stringify(originDir)};`,
      `const call = { name: ${JSON.stringify(name)}, ppid: process.ppid };`,
      `appendFileSync(${JSON.stringify(callPath)}, JSON.stringify(call) + '\\n');`,
      'const result = (text) =>',
      '  process.stdout.write(JSON.stringify({ result: text, total_cost_usd: 2 }));',
      source,
      '',
    ];

    writeFileSync(path, lineList.join('\n'), { mode: EXECUTABLE_MODE });

    return path;
  };

const copyScripts = (originDir) => {
  for (const path of COPIED_PATH_LIST) {
    cpSync(join(REPO_ROOT, path), join(originDir, path), {
      recursive: true,
      filter: (source) => !SKIPPED_NAME_SET.has(basename(source)) && !source.endsWith('.test.mjs'),
    });
  }
};

const createLoopConfig = (notifyPath) => {
  const config = readJson(TEST_CONFIG_PATH);

  return {
    ...config,
    project: { ...config.project, envExamplePaths: [] },
    roles: {
      ...config.roles,
      [LOOP_ROLE]: { ...config.roles[LOOP_ROLE], tickBudgetUsd: TICK_BUDGET_USD },
    },
    notify: { command: notifyPath },
  };
};

const parseLoopOutput = (text) => {
  const [json = null] = text.match(RESULT_PATTERN) ?? [];

  // A process that a signal ends at once prints no result.
  return JSON.parse(json);
};

const readProcessTable = () =>
  spawnSync('ps', ['-A', '-o', 'pid,ppid,stat,args'], { encoding: 'utf8' }).stdout ?? '';

// What the test limit alone would hide: a loop that waits after a failed step looks like a hang.
const describeUnfinishedLoop = ({ child, stdoutList, stderrList, readLog }) => {
  const processList = readProcessTable()
    .split('\n')
    .filter((line) => line.split(/\s+/).includes(String(child.pid)));

  return [
    `the loop did not end in ${LOOP_TIMEOUT_MS} ms`,
    `log: ${JSON.stringify(readLog())}`,
    `stdout: ${stdoutList.join('')}`,
    `stderr: ${stderrList.join('')}`,
    `processes: ${processList.join('\n')}`,
  ].join('\n');
};

const createLoopStarter =
  ({ mainDir, env, childList, readLog }) =>
  (...argList) => {
    const scriptPath = join(mainDir, 'scripts', 'afk', 'afk-loop.mjs');
    const child = spawn(process.execPath, [scriptPath, LOOP_ROLE, ...argList], {
      cwd: mainDir,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stdoutList = [];
    const stderrList = [];

    childList.push(child);
    child.stdout.on('data', (chunk) => stdoutList.push(chunk));
    child.stderr.on('data', (chunk) => stderrList.push(chunk));

    const finished = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(describeUnfinishedLoop({ child, stdoutList, stderrList, readLog })));
      }, LOOP_TIMEOUT_MS);

      child.on('close', (exitCode) => {
        clearTimeout(timer);
        resolve({ exitCode, output: parseLoopOutput(stdoutList.join('')) });
      });
    });

    // A test may wait for something else first. Its `await finished` still gets the error.
    finished.catch(() => {});

    return { child, finished };
  };

const createCommitter =
  ({ git, originDir }) =>
  (path, text) => {
    writeFileSync(join(originDir, path), text);
    git(originDir, 'add', '--all');
    git(originDir, 'commit', '--quiet', '--message', `change ${path}`);

    return git(originDir, 'rev-parse', 'HEAD');
  };

const prepareOrigin = ({ git, originDir, writeCommand, commitFile }) => {
  git(originDir, 'init', '--quiet', '--initial-branch', 'main');
  copyScripts(originDir);
  writeFileSync(join(originDir, '.gitignore'), 'node_modules\n.afk\n.claude/worktrees\n');
  writeFileSync(join(originDir, 'pnpm-lock.yaml'), 'first\n');

  const config = createLoopConfig(writeCommand('notify', ''));

  commitFile(CONFIG_FILE_NAME, JSON.stringify(config));
};

const writeFakeCommands = ({ writeCommand, claudeSource }) => {
  writeCommand('gh', "process.stdout.write('[[]]');");
  writeCommand('pnpm', PNPM_SOURCE);
  writeCommand('claude', claudeSource);
};

const prepareDirs = () => {
  const parentDir = realpathSync(tmpdir());
  const root = mkdtempSync(join(parentDir, 'afk-runner-'));
  const dirMap = { root, originDir: join(root, 'origin'), binDir: join(root, 'bin') };

  mkdirSync(dirMap.originDir);
  mkdirSync(dirMap.binDir);

  return { ...dirMap, mainDir: join(root, 'main'), callPath: join(root, 'calls.jsonl') };
};

const createReaders = ({ mainDir, callPath }) => ({
  runnerDir: join(mainDir, '.claude', 'worktrees', `afk-runner-${LOOP_AGENT}`),
  lockPath: join(mainDir, '.git', 'supertool-locks', `afk-${LOOP_AGENT}.lock`),
  readConfig: () => readJson(join(mainDir, CONFIG_FILE_NAME)),
  listCalls: (name) => readJsonLines(callPath).filter((call) => call.name === name),
  readLog: () => readJsonLines(join(mainDir, '.afk', 'logs', `${LOOP_AGENT}.jsonl`)),
});

// A failed test can leave a loop behind, which would then wait and work on for ever.
const removeRepository = ({ root, childList }) => {
  for (const child of childList) {
    child.kill('SIGTERM');
  }

  rmSync(root, { recursive: true, force: true });
};

const createLoopControls = (dirMap, env) => {
  const childList = [];
  const readers = createReaders(dirMap);
  const { root, mainDir } = dirMap;

  return {
    ...readers,
    startLoop: createLoopStarter({ mainDir, env, childList, readLog: readers.readLog }),
    remove: () => removeRepository({ root, childList }),
  };
};

/*
 * A real repository with an `origin` and the afk scripts of this checkout; `gh`, `pnpm`, `claude`
 * and the notifier are fakes in the PATH.
 */
export const createLoopRepository = ({ claudeSource = "result('AFK-NEXT: idle');" } = {}) => {
  const dirMap = prepareDirs();
  const { root, originDir, mainDir, binDir } = dirMap;
  const env = createEnv(binDir);
  const git = createGitRunner(env);
  const writeCommand = createCommandWriter(dirMap);
  const commitFile = createCommitter({ git, originDir });

  prepareOrigin({ git, originDir, writeCommand, commitFile });
  git(root, 'clone', '--quiet', originDir, mainDir);
  writeFakeCommands({ writeCommand, claudeSource });

  return {
    originDir,
    mainDir,
    env,
    git,
    writeCommand,
    commitFile,
    commitConfig: (config) => commitFile(CONFIG_FILE_NAME, JSON.stringify(config)),
    ...createLoopControls(dirMap, env),
  };
};

export const writeLockOfPid = ({ lockPath, pid }) => {
  mkdirSync(dirname(lockPath), { recursive: true });
  writeFileSync(lockPath, JSON.stringify({ pid, token: 'old' }));
};

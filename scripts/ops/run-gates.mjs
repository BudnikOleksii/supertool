import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join, relative } from 'node:path';
import { argv, env, exit, stdout } from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

import { EMPTY_LENGTH, EXIT_CODE } from './changed-areas.mjs';

export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

const CI_WORKFLOW_PATH = join(REPO_ROOT, '.github', 'workflows', 'ci.yml');
const LOG_DIRECTORY = join(REPO_ROOT, '.afk', 'gates');
const ENV_BLOCK_PATTERN = /^env:\n(?<body>(?: {2}\S.*\n)+)/mu;
const ENV_LINE_PATTERN = /^ {2}(?<name>[A-Z][A-Z\d_]*): (?<value>[^\s'"#$][^\s'"]*)$/u;
const TASK_PATTERN = /^\S+?:(?<task>[a-z][a-z:-]*): /u;
const FILTER_PREFIX = '--filter=';
const FORCE_FLAG = '--force';
const LOG_EXTENSION_PATTERN = /\.log$/u;
const TAIL_LINE_COUNT = 60;
const NAME_COLUMN_WIDTH = 13;
const DURATION_COLUMN_WIDTH = 5;
const MS_PER_SECOND = 1000;

// Gates of one stream run one after another, the two streams side by side. The turbo tasks with
// `dependsOn: ["^build"]` share a stream, so that no two of them build a package at once.
// `isPerPackage`: packages have a turbo task of this name, so `--filter` narrows the gate.
export const STREAM_LIST = [
  [
    { name: 'fmt:check' },
    { name: 'ai:check' },
    { name: 'i18n:parity' },
    { name: 'afk:specs', argumentList: ['check'] },
    { name: 'afk:prds', argumentList: ['check'] },
    { name: 'afk:evals', argumentList: ['check'] },
    { name: 'lint', isTurbo: true, isPerPackage: true },
    { name: 'stylelint', isTurbo: true },
    { name: 'lint:arch' },
  ],
  [
    { name: 'build', isTurbo: true, isPerPackage: true },
    { name: 'type-check', isTurbo: true, isPerPackage: true },
    { name: 'test', isTurbo: true, isPerPackage: true },
  ],
];

const GATE_LIST = STREAM_LIST.flat();
const USAGE = `usage: pnpm gates [<gate>…] [${FILTER_PREFIX}<package>]\n  gates: ${GATE_LIST.map(({ name }) => name).join(', ')}\n`;

// The placeholders of the top-level `env:` block are public: CI builds the API with them.
export const parsePlaceholderEnv = (workflow) => {
  const body = ENV_BLOCK_PATTERN.exec(workflow)?.groups.body;

  if (body === undefined) {
    throw new Error('ci.yml has no top-level env block');
  }

  return Object.fromEntries(
    body
      .trimEnd()
      .split('\n')
      .map((line) => {
        const match = ENV_LINE_PATTERN.exec(line);

        if (match === null) {
          throw new Error(`cannot read the env line of ci.yml: "${line.trim()}"`);
        }

        return [match.groups.name, match.groups.value];
      }),
  );
};

export const parseGateRequest = (argumentList) => {
  const filterList = argumentList.filter((argument) => argument.startsWith(FILTER_PREFIX));
  const nameList = argumentList.filter((argument) => !argument.startsWith(FILTER_PREFIX));
  const unknownList = nameList.filter((name) => !GATE_LIST.some((gate) => gate.name === name));

  if (unknownList.length > EMPTY_LENGTH) {
    return { problem: `unknown gate: ${unknownList.join(', ')}` };
  }

  const checkIsRequested = ({ name }) =>
    nameList.length === EMPTY_LENGTH || nameList.includes(name);
  const streamList = STREAM_LIST.map((stream) => stream.filter(checkIsRequested)).filter(
    (stream) => stream.length > EMPTY_LENGTH,
  );

  if (
    filterList.length > EMPTY_LENGTH &&
    streamList.flat().some(({ isPerPackage }) => !isPerPackage)
  ) {
    return { problem: `${FILTER_PREFIX} needs the names of per-package gates, for example "test"` };
  }

  return { streamList, filterList };
};

export const buildGateArgumentList = ({ gate, filterList }) => [
  gate.name,
  ...(gate.argumentList ?? []),
  ...(gate.isTurbo ? [FORCE_FLAG, ...filterList] : []),
];

const write = (text) => stdout.write(text);

const formatDuration = (startedAt) => `${Math.round((Date.now() - startedAt) / MS_PER_SECOND)}s`;

export const runProcess = ({ argumentList, logPath, childEnv, command = 'pnpm' }) =>
  new Promise((resolve) => {
    const log = createWriteStream(logPath);
    const child = spawn(command, argumentList, {
      cwd: REPO_ROOT,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    child.on('error', (error) => {
      log.end(`${error.message}\n`, () => resolve(EXIT_CODE.FAILURE));
    });
    child.on('close', (exitCode) => {
      log.end(() => resolve(exitCode ?? EXIT_CODE.FAILURE));
    });
  });

const readTail = (logPath) =>
  readFileSync(logPath, 'utf8').trimEnd().split('\n').slice(-TAIL_LINE_COUNT).join('\n');

// Turbo exits with 0 when no package in scope has the task, so the log has to show a run of it.
// Such a line starts with the package and the task: "@supertool/api:test: …".
const checkHasRun = ({ gate, logPath }) =>
  !gate.isPerPackage ||
  stripVTControlCharacters(readFileSync(logPath, 'utf8'))
    .split('\n')
    .some((line) => TASK_PATTERN.exec(line)?.groups.task === gate.name);

// A second run must not erase what the first one said about a failure.
const keepPreviousLog = (logPath) => {
  if (existsSync(logPath)) {
    renameSync(logPath, logPath.replace(LOG_EXTENSION_PATTERN, '.previous.log'));
  }
};

const runGate = async ({ gate, filterList, childEnv, runCommand, logDirectory }) => {
  const argumentList = buildGateArgumentList({ gate, filterList });
  const logPath = join(logDirectory, `${gate.name.replaceAll(':', '-')}.log`);
  const startedAt = Date.now();

  keepPreviousLog(logPath);

  const exitCode = await runCommand({ argumentList, logPath, childEnv });
  const isEmpty = exitCode === EXIT_CODE.OK && !checkHasRun({ gate, logPath });
  const isGreen = exitCode === EXIT_CODE.OK && !isEmpty;

  write(
    `${isGreen ? 'ok  ' : 'FAIL'} ${gate.name.padEnd(NAME_COLUMN_WIDTH)} ${formatDuration(startedAt).padStart(DURATION_COLUMN_WIDTH)}  pnpm ${argumentList.join(' ')}${isEmpty ? ' (no package ran this task)' : ''}\n`,
  );

  return { name: gate.name, isGreen, logPath };
};

const runStream = async ({ stream, ...runOptions }) => {
  const resultList = [];

  for (const gate of stream) {
    resultList.push(await runGate({ gate, ...runOptions }));
  }

  return resultList;
};

const reportResultList = (resultList) => {
  const failedList = resultList.filter(({ isGreen }) => !isGreen);

  for (const { name, logPath } of failedList) {
    write(`\n--- ${name}: the end of ${relative(REPO_ROOT, logPath)}\n${readTail(logPath)}\n`);
  }

  if (failedList.length > EMPTY_LENGTH) {
    write(`\ngates: failed: ${failedList.map(({ name }) => name).join(', ')}\n`);

    return EXIT_CODE.FAILURE;
  }

  write(`gates: ${resultList.length} of ${resultList.length} green\n`);

  return EXIT_CODE.OK;
};

export const runGates = async ({
  argumentList,
  runCommand = runProcess,
  logDirectory = LOG_DIRECTORY,
  baseEnv = env,
}) => {
  const { problem, streamList, filterList } = parseGateRequest(argumentList);

  if (problem !== undefined) {
    write(`gates: ${problem}\n${USAGE}`);

    return EXIT_CODE.FAILURE;
  }

  const placeholderEnv = parsePlaceholderEnv(readFileSync(CI_WORKFLOW_PATH, 'utf8'));
  const childEnv = { ...baseEnv, ...placeholderEnv };

  mkdirSync(logDirectory, { recursive: true });

  const streamResultList = await Promise.all(
    streamList.map((stream) =>
      runStream({ stream, filterList, childEnv, runCommand, logDirectory }),
    ),
  );

  return reportResultList(streamResultList.flat());
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(await runGates({ argumentList: scriptArgumentList }));
}

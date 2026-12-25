import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pid, stderr } from 'node:process';
import { parseArgs } from 'node:util';

import { EMPTY_LENGTH, JSON_INDENT } from '../ops/changed-areas.mjs';
import { getWorktreePath, listenForStopSignal, resolveMainRoot } from './afk-loop.mjs';
import { runChildProcess, runStep } from './child-process.mjs';
import { createUsageError, EXIT_CODE, runCli } from './cli.mjs';
import { loadConfig, REPO_ROOT } from './config.mjs';
import { COUNT_STEP, FIRST_INDEX } from './constants.mjs';
import { fetchCommits, readSkillFilesAt, replayCase } from './eval-replay.mjs';
import {
  checkEvals,
  EVAL_ROLE,
  getRunDir,
  GRADE,
  gradeCase,
  hashFileList,
  readCaseFileList,
  readCaseList,
  selectCaseList,
  SUITE,
} from './eval-suite.mjs';
import { NO_COST_USD } from './run-log.mjs';
import { BASE_REF } from './runner-checkout.mjs';

const USAGE =
  'usage: evals.mjs run [--smoke | --case <id>…] [--skill-ref <ref>] [--max-cost-usd <n>] | check; run costs money, check reads files only';
const COMMAND = { RUN: 'run', CHECK: 'check' };
const DEFAULT_MAX_COST_USD = '8';
// The most expensive replay so far cost 1.40 USD. Less than this cannot pay for one more.
export const RUN_RESERVE_USD = 1.5;
const FAILURE_LIMIT = 2;
const USD_FRACTION_DIGITS = 2;
const SHORT_HASH_LENGTH = 8;
const TIME_LENGTH = 19;

export const STOP_REASON = {
  // In the file until the last case is done, so a killed process leaves it.
  RUNNING: 'running',
  MAX_COST: 'max-cost',
  SIGNAL: 'signal',
  FAILED: 'failed',
};

const writeProgress = (text) => stderr.write(`afk-evals: ${text}\n`);

export const createEvalDeps = () => {
  const config = loadConfig();
  const mainRoot = resolveMainRoot();

  return {
    rootDir: REPO_ROOT,
    mainRoot,
    evalsPath: config.evals,
    model: config.roles[EVAL_ROLE].model,
    runBudgetUsd: config.roles[EVAL_ROLE].tickBudgetUsd,
    runProcess: runChildProcess,
    getWorktreePath: (runNumber) =>
      getWorktreePath(mainRoot, `${EVAL_ROLE}-replay-${pid}-${runNumber}`),
    removeDir: (path) => rmSync(path, { recursive: true, force: true }),
    listenForStopSignal,
    writeProgress,
    now: () => new Date(),
  };
};

const getSuite = ({ smoke, case: idList }) => {
  if (smoke && idList !== undefined) {
    throw createUsageError('--smoke and --case exclude each other');
  }

  if (smoke) {
    return SUITE.SMOKE;
  }

  return idList === undefined ? SUITE.FULL : SUITE.CASES;
};

const selectRequestedList = ({ caseList, suite, idList = [] }) => {
  const unknownList = idList.filter((id) => !caseList.some((evalCase) => evalCase.id === id));

  if (unknownList.length > EMPTY_LENGTH) {
    throw createUsageError(
      `unknown case ${unknownList.join(', ')}; the cases are ${caseList.map(({ id }) => id).join(', ')}`,
    );
  }

  return suite === SUITE.CASES
    ? caseList.filter(({ id }) => idList.includes(id))
    : selectCaseList(caseList, suite);
};

const parseMaxCost = (text) => {
  const maxCostUsd = Number(text);

  if (!Number.isFinite(maxCostUsd) || maxCostUsd <= NO_COST_USD) {
    throw createUsageError(`--max-cost-usd must be a positive number, got "${text}"`);
  }

  return maxCostUsd;
};

const createRecordWriter = (deps, record) => {
  const directory = join(deps.rootDir, getRunDir(deps.evalsPath));
  const time = record.startedAt.slice(FIRST_INDEX, TIME_LENGTH).replaceAll(':', '');
  const name = `${time}-${record.suite}-${record.hash.slice(FIRST_INDEX, SHORT_HASH_LENGTH)}.json`;
  const path = join(directory, name);

  mkdirSync(directory, { recursive: true });

  return {
    path: join(getRunDir(deps.evalsPath), name),
    // After every run: a process that is killed leaves what was paid for.
    save: () => writeFileSync(path, `${JSON.stringify(record, null, JSON_INDENT)}\n`),
  };
};

const roundUsd = (value) => Number(value.toFixed(USD_FRACTION_DIGITS + USD_FRACTION_DIGITS));

const getStopReason = ({ record, getStopSignal }) => {
  if (getStopSignal() !== null) {
    return STOP_REASON.SIGNAL;
  }

  return record.maxCostUsd - record.costUsd < RUN_RESERVE_USD ? STOP_REASON.MAX_COST : null;
};

const replayOnce = async (deps, { run, evalCase }) => {
  const { record } = run;
  const leftUsd = roundUsd(record.maxCostUsd - record.costUsd);

  run.runNumber += COUNT_STEP;

  return replayCase(deps, {
    evalCase,
    skillSha: record.skillSha,
    budgetUsd: Math.min(deps.runBudgetUsd, leftUsd),
    runNumber: run.runNumber,
  });
};

const addFailure = (deps, { run, evalCase, result }) => {
  run.record.failureList.push({ id: evalCase.id, ...result });
  run.save();
  deps.writeProgress(`${evalCase.id}: the run failed: ${result.failure}`);
};

/*
 * A failed run says nothing about the reviewer, so it is repeated once and is no miss. After two in
 * a row the machine or the account needs a human.
 */
const replayUntilAnswer = async (deps, { run, evalCase }) => {
  for (let attempt = 0; attempt < FAILURE_LIMIT; attempt += COUNT_STEP) {
    const stopReason = getStopReason(run);

    if (stopReason !== null) {
      return { stopReason };
    }

    const result = await replayOnce(deps, { run, evalCase });

    run.record.costUsd = roundUsd(run.record.costUsd + result.costUsd);

    if (result.failure === undefined) {
      return { result };
    }

    addFailure(deps, { run, evalCase, result });
  }

  return { stopReason: getStopReason(run) ?? STOP_REASON.FAILED };
};

const formatUsd = (value) => `${value.toFixed(USD_FRACTION_DIGITS)} USD`;

const addResult = (deps, { run, entry, evalCase, result }) => {
  const { record } = run;
  const { runList } = entry;
  const answer = result.isHit ? 'hit' : 'miss';

  runList.push(result);
  entry.grade = gradeCase({ suite: record.suite, expected: evalCase.expected, runList });
  run.save();
  deps.writeProgress(
    `${entry.id} run ${runList.length}: ${answer} (${result.verdict}), ${formatUsd(result.costUsd)}, ${formatUsd(record.costUsd)} in total`,
  );
};

const runCase = async (deps, { run, evalCase }) => {
  const entry = {
    id: evalCase.id,
    expected: evalCase.expected.verdict,
    grade: null,
    runList: [],
  };

  run.record.caseList.push(entry);

  while (entry.grade === null) {
    const { stopReason, result } = await replayUntilAnswer(deps, { run, evalCase });

    if (stopReason !== undefined) {
      return stopReason;
    }

    addResult(deps, { run, entry, evalCase, result });
  }

  return null;
};

const runCaseList = async (deps, { run, caseList }) => {
  for (const evalCase of caseList) {
    const stopReason = await runCase(deps, { run, evalCase });

    if (stopReason !== null) {
      return stopReason;
    }
  }

  return null;
};

const getExitCode = ({ stopReason, caseList }) => {
  if (stopReason !== null) {
    return EXIT_CODE.PENDING;
  }

  return caseList.every(({ grade }) => grade === GRADE.GREEN) ? EXIT_CODE.OK : EXIT_CODE.FAILURE;
};

const readCliVersion = async (deps) => {
  const output = await runStep(deps, ['claude', '--version'], { cwd: deps.mainRoot });

  return output.trim();
};

const resolveSkillSha = async (deps, ref) => {
  const output = await runStep(deps, ['git', 'rev-parse', '--verify', `${ref}^{commit}`], {
    cwd: deps.mainRoot,
  });

  return output.trim();
};

const createRecord = async (deps, { suite, skillRef, maxCostUsd }) => {
  const skillSha = await resolveSkillSha(deps, skillRef);
  const skillFileList = await readSkillFilesAt(deps, skillSha);

  return {
    role: EVAL_ROLE,
    suite,
    hash: hashFileList([...skillFileList, ...readCaseFileList(deps)]),
    skillRef,
    skillSha,
    model: deps.model,
    cliVersion: await readCliVersion(deps),
    startedAt: deps.now().toISOString(),
    finishedAt: null,
    maxCostUsd,
    costUsd: NO_COST_USD,
    stopReason: STOP_REASON.RUNNING,
    failureList: [],
    caseList: [],
  };
};

const summarizeCase = ({ id, grade, runList }) => ({
  id,
  grade,
  hitCount: runList.filter(({ isHit }) => isHit).length,
  runCount: runList.length,
});

const buildReport = ({ record, path }) => {
  const { suite, stopReason, costUsd, caseList } = record;
  const exitCode = getExitCode(record);

  return {
    output: {
      ok: exitCode === EXIT_CODE.OK,
      path,
      suite,
      stopReason,
      costUsd,
      gradeList: caseList.map(summarizeCase),
    },
    exitCode,
  };
};

const runSuite = async (deps, { suite, caseList, skillRef, maxCostUsd }) => {
  await fetchCommits(deps, caseList);

  const record = await createRecord(deps, { suite, skillRef, maxCostUsd });
  const { path, save } = createRecordWriter(deps, record);
  const run = { record, save, runNumber: 0, getStopSignal: deps.listenForStopSignal() };

  record.stopReason = await runCaseList(deps, { run, caseList });
  record.finishedAt = deps.now().toISOString();
  save();

  return buildReport({ record, path });
};

const runEvals = (deps, values) => {
  if (deps.evalsPath === undefined) {
    throw createUsageError('afk.config.json has no "evals" path');
  }

  const suite = getSuite(values);

  return runSuite(deps, {
    suite,
    caseList: selectRequestedList({ caseList: readCaseList(deps), suite, idList: values.case }),
    skillRef: values['skill-ref'],
    maxCostUsd: parseMaxCost(values['max-cost-usd']),
  });
};

const parseCommand = (argList) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      smoke: { type: 'boolean', default: false },
      case: { type: 'string', multiple: true },
      'skill-ref': { type: 'string', default: BASE_REF },
      'max-cost-usd': { type: 'string', default: DEFAULT_MAX_COST_USD },
    },
  });
  const [command, ...restList] = positionals;

  if (!Object.values(COMMAND).includes(command) || restList.length > EMPTY_LENGTH) {
    throw createUsageError(USAGE);
  }

  if (command === COMMAND.CHECK && argList.length > COUNT_STEP) {
    throw createUsageError('check takes no options');
  }

  return { command, values };
};

export const main = async (argList, createDeps = createEvalDeps) => {
  const { command, values } = parseCommand(argList);
  const deps = createDeps();

  if (command === COMMAND.RUN) {
    return runEvals(deps, values);
  }

  const output = checkEvals(deps);

  return { output, exitCode: output.ok ? EXIT_CODE.OK : EXIT_CODE.FAILURE };
};

if (import.meta.main) {
  await runCli(main);
}

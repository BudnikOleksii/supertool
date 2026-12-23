import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { stdout } from 'node:process';

import { FIXTURE_NAMESPACE } from '../rules/namespaces.mjs';
import { CHECK_KIND, CHECK_LIST } from '../rules/registry.mjs';
import { prepareConcurrencyLimit } from './concurrency-limit.mjs';
import { runArchitectureLint } from './oxlint-runner.mjs';
import {
  FIXTURE_PLUGIN_PATH,
  FIXTURE_ROOT,
  FIXTURE_SUPPORT_DIRECTORY,
  PLUGIN_ROOT,
} from './paths.mjs';

export const FIXTURE_KIND = {
  BAD: 'bad',
  GOOD: 'good',
};

const FIXTURE_KIND_LIST = Object.values(FIXTURE_KIND);
const OPTIONS_FILE = 'options.json';
const FIXTURE_MARKER_RULE_ID = `${FIXTURE_NAMESPACE}/marker`;
const TEMPORARY_DIRECTORY_PREFIX = 'supertool-contour-';
const CONFIG_FILE = 'fixture.oxlintrc.json';

const runLimited = prepareConcurrencyLimit(availableParallelism());

const lintFixtures = (options) => runLimited(() => runArchitectureLint(options));

const waitForEveryResult = async (promiseList) => {
  await Promise.allSettled(promiseList);

  return Promise.all(promiseList);
};

export const getCaseProblem = ({ checkId, kind, name, violationList }) => {
  if (kind === FIXTURE_KIND.BAD && !violationList.some(({ ruleId }) => ruleId === checkId)) {
    return `${checkId}: bad fixture "${name}" produced no error of this rule (false green)`;
  }

  if (kind === FIXTURE_KIND.GOOD && violationList.length > 0) {
    const detail = violationList.map(({ ruleId, message }) => `${ruleId}: ${message}`).join('; ');

    return `${checkId}: good fixture "${name}" produced an error (${detail})`;
  }

  return undefined;
};

export const getCheckProblemList = ({ checkId, caseList }) => {
  const missingProblemList = FIXTURE_KIND_LIST.filter(
    (kind) => !caseList.some((fixtureCase) => fixtureCase.kind === kind),
  ).map((kind) => `${checkId}: no ${kind} fixture; a rule counts only with both kinds (T-08)`);
  const caseProblemList = caseList
    .map((fixtureCase) => getCaseProblem({ checkId, ...fixtureCase }))
    .filter((problem) => problem !== undefined);

  return [...missingProblemList, ...caseProblemList];
};

export const getUnregisteredProblemList = ({ fixtureIdList, checkIdList }) =>
  fixtureIdList
    .filter((fixtureId) => !checkIdList.includes(fixtureId))
    .map((fixtureId) => `${fixtureId}: fixtures exist but no check with this id is registered`);

export const checkFixtures = async ({ checkList, fixtureIdList, getCaseList }) => {
  const reportList = await waitForEveryResult(
    checkList.map(async (check) => {
      const { caseList, problemList = [] } = await getCaseList(check);

      return {
        checkId: check.id,
        caseList,
        problemList: [...problemList, ...getCheckProblemList({ checkId: check.id, caseList })],
      };
    }),
  );
  const unregisteredProblemList = getUnregisteredProblemList({
    fixtureIdList,
    checkIdList: checkList.map(({ id }) => id),
  });

  return {
    reportList,
    problemList: [
      ...reportList.flatMap(({ problemList }) => problemList),
      ...unregisteredProblemList,
    ],
  };
};

const listVisibleEntries = (directory) => {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true }).filter(
    (entry) => !entry.name.startsWith('.'),
  );
};

export const listFixtureIds = (fixtureRoot = FIXTURE_ROOT) =>
  listVisibleEntries(fixtureRoot)
    .filter((entry) => entry.isDirectory() && entry.name !== FIXTURE_SUPPORT_DIRECTORY)
    .flatMap((namespace) =>
      listVisibleEntries(join(fixtureRoot, namespace.name))
        .filter((entry) => entry.isDirectory())
        .map((entry) => `${namespace.name}/${entry.name}`),
    );

const getCaseName = (entryName) => entryName.split('.').at(0);

const listCaseEntries = (checkDirectory) =>
  FIXTURE_KIND_LIST.flatMap((kind) =>
    listVisibleEntries(join(checkDirectory, kind)).map((entry) => ({
      kind,
      name: getCaseName(entry.name),
      relativePath: `${kind}/${entry.name}`,
      directory: entry.isDirectory(),
    })),
  );

const readRuleOptionList = (checkDirectory) => {
  const optionsPath = join(checkDirectory, OPTIONS_FILE);

  if (!existsSync(optionsPath)) {
    return [];
  }

  return JSON.parse(readFileSync(optionsPath, 'utf8'));
};

const prepareFixtureConfig = ({ checkId, checkDirectory }) => {
  const namespace = checkId.split('/').at(0);

  return {
    jsPlugins: [join(PLUGIN_ROOT, `${namespace}.mjs`), FIXTURE_PLUGIN_PATH],
    plugins: [],
    categories: { correctness: 'off' },
    rules: {
      [checkId]: ['error', ...readRuleOptionList(checkDirectory)],
      [FIXTURE_MARKER_RULE_ID]: 'error',
    },
  };
};

const REPO_LIKE_PATH_LIST = ['.'];

const lintCaseEntry = ({ entry, checkDirectory, configPath, fileRun }) => {
  if (!entry.directory) {
    return {
      violationList: fileRun.violationList.filter(({ file }) => file === entry.relativePath),
      unexpectedList: [],
    };
  }

  return lintFixtures({
    cwd: join(checkDirectory, entry.relativePath),
    configPath,
    pathList: REPO_LIKE_PATH_LIST,
  });
};

const getLintCaseList = async ({ check, checkDirectory, caseEntryList }) => {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), TEMPORARY_DIRECTORY_PREFIX));

  try {
    const configPath = join(temporaryDirectory, CONFIG_FILE);

    writeFileSync(
      configPath,
      JSON.stringify(prepareFixtureConfig({ checkId: check.id, checkDirectory })),
    );

    const fileRun = await lintFixtures({
      cwd: checkDirectory,
      configPath,
      pathList: caseEntryList
        .filter(({ directory }) => !directory)
        .map(({ relativePath }) => relativePath),
    });
    const resultList = await Promise.all(
      caseEntryList.map(async (entry) => ({
        entry,
        ...(await lintCaseEntry({ entry, checkDirectory, configPath, fileRun })),
      })),
    );
    const unexpectedList = [
      ...fileRun.unexpectedList,
      ...resultList.flatMap(({ entry, unexpectedList: caseUnexpectedList }) =>
        caseUnexpectedList.map(({ file, message }) => ({
          file: `${entry.relativePath}/${file}`,
          message,
        })),
      ),
    ];

    return {
      caseList: resultList.map(({ entry, violationList }) => ({
        kind: entry.kind,
        name: entry.name,
        violationList,
      })),
      problemList: unexpectedList.map(
        ({ file, message }) => `${check.id}: unexpected diagnostic in ${file}: ${message}`,
      ),
    };
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
};

const getScriptCaseList = ({ check, checkDirectory, caseEntryList }) => ({
  caseList: caseEntryList.map(({ kind, name, relativePath }) => ({
    kind,
    name,
    violationList: check
      .checkFixtureCase({ path: join(checkDirectory, relativePath) })
      .map((message) => ({ ruleId: check.id, message })),
  })),
});

export const prepareCaseListReader =
  (fixtureRoot = FIXTURE_ROOT) =>
  (check) => {
    const checkDirectory = join(fixtureRoot, check.id);
    const caseEntryList = listCaseEntries(checkDirectory);

    if (caseEntryList.length === 0) {
      return { caseList: [] };
    }

    if (check.kind === CHECK_KIND.LINT) {
      return getLintCaseList({ check, checkDirectory, caseEntryList });
    }

    return getScriptCaseList({ check, checkDirectory, caseEntryList });
  };

const countCases = (caseList, kind) =>
  caseList.filter((fixtureCase) => fixtureCase.kind === kind).length;

export const formatFixtureResult = ({ reportList, problemList }) => {
  const lineList = reportList.map(({ checkId, caseList, problemList: checkProblemList }) => {
    const mark = checkProblemList.length === 0 ? 'ok  ' : 'FAIL';
    const bad = countCases(caseList, FIXTURE_KIND.BAD);
    const good = countCases(caseList, FIXTURE_KIND.GOOD);

    return `${mark}  ${checkId}  (bad ${bad}, good ${good})`;
  });
  const summary =
    problemList.length === 0
      ? `check-fixtures: ${reportList.length} checks, every bad fixture fails and every good one passes`
      : `check-fixtures: ${problemList.length} problems`;

  return [...lineList, ...problemList.map((problem) => `  - ${problem}`), summary].join('\n');
};

export const main = async ({ checkList = CHECK_LIST, fixtureRoot = FIXTURE_ROOT } = {}) => {
  const result = await checkFixtures({
    checkList,
    fixtureIdList: listFixtureIds(fixtureRoot),
    getCaseList: prepareCaseListReader(fixtureRoot),
  });

  stdout.write(`${formatFixtureResult(result)}\n`);

  return result.problemList.length === 0 ? 0 : 1;
};

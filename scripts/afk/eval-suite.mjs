import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, EXIT_CODE } from './cli.mjs';
import { VERDICT } from './review.mjs';
import { checkIsBlockingItem } from './story-review.mjs';

export const EVAL_ROLE = 'code-reviewer';
// The files that decide what the reviewer does. A change of any of them needs a new run.
export const SKILL_DIR_LIST = [`.claude/skills/afk-${EVAL_ROLE}`, '.claude/skills/afk-preamble'];

// `cases`: a run of chosen cases. It is evidence, never an answer for `check`.
export const SUITE = { FULL: 'full', SMOKE: 'smoke', CASES: 'cases' };
export const GRADE = { GREEN: 'green', RED: 'red' };
export const CHECK_STATUS = {
  GREEN: 'GREEN',
  RED: 'RED',
  NOT_RUN: 'NOT RUN',
  NOT_CONFIGURED: 'NOT CONFIGURED',
};

const CASES_FILE_NAME = 'cases.json';
const PATCH_DIR_NAME = 'patches';
const RUN_DIR_NAME = 'runs';
const RECORD_EXTENSION = '.json';
const PATTERN_FLAGS = 'i';
const EMPTY_PATTERN = '(?:)';
const RUN_COUNT = 3;
const DEFECT_HIT_COUNT = 2;
const CLEAN_HIT_COUNT = 5;
const SINGLE_MISS = 1;
const SHA_PATTERN = /^[0-9a-f]{40}$/;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const getEvalDir = (evalsPath) => join(evalsPath, EVAL_ROLE);
export const getRunDir = (evalsPath) => join(getEvalDir(evalsPath), RUN_DIR_NAME);

const checkIsTextList = (value) =>
  Array.isArray(value) &&
  value.length > EMPTY_LENGTH &&
  value.every((text) => typeof text === 'string');

const checkIsPattern = (text) => {
  try {
    return typeof text === 'string' && new RegExp(text, PATTERN_FLAGS).source !== EMPTY_PATTERN;
  } catch {
    return false;
  }
};

const checkIsFinding = ({ path, pattern, itemList }) =>
  itemList === undefined
    ? typeof path === 'string' && path !== '' && checkIsPattern(pattern)
    : checkIsTextList(itemList);

const checkIsExpectation = (expected) =>
  expected?.verdict === VERDICT.PASS ||
  (expected?.verdict === VERDICT.CHANGES &&
    Array.isArray(expected.findingList) &&
    expected.findingList.length > EMPTY_LENGTH &&
    expected.findingList.every(checkIsFinding));

const listCaseProblems = (evalCase) => [
  ...(ID_PATTERN.test(evalCase.id ?? '') ? [] : ['id must be kebab-case']),
  ...(Number.isInteger(evalCase.pr) ? [] : ['pr must be a number']),
  ...(SHA_PATTERN.test(evalCase.sha ?? '') ? [] : ['sha must be the full commit']),
  ...(checkIsExpectation(evalCase.expected)
    ? []
    : ['expected needs verdict "pass", or "changes" with a findingList']),
];

const createCasesError = (path, problemList) =>
  new AfkError({
    code: 'invalid-eval-cases',
    message: `${path}: ${problemList.join('; ')}`,
    exitCode: EXIT_CODE.USAGE,
  });

const listSuiteProblems = (caseList) => {
  if (!Array.isArray(caseList) || caseList.length === EMPTY_LENGTH) {
    return ['needs a caseList'];
  }

  const idList = caseList.map(({ id }) => id);

  return [
    ...(new Set(idList).size === idList.length ? [] : ['two cases have the same id']),
    ...(caseList.some(({ isSmoke }) => isSmoke === true) ? [] : ['no case has isSmoke']),
    ...caseList.flatMap((evalCase) =>
      listCaseProblems(evalCase).map((problem) => `${evalCase.id}: ${problem}`),
    ),
  ];
};

const parseJsonFile = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw createCasesError(path, [error.message]);
  }
};

export const readCaseList = ({ rootDir, evalsPath }) => {
  const path = join(rootDir, getEvalDir(evalsPath), CASES_FILE_NAME);
  const { caseList } = parseJsonFile(path);
  const problemList = listSuiteProblems(caseList);

  if (problemList.length > EMPTY_LENGTH) {
    throw createCasesError(path, problemList);
  }

  return caseList;
};

const listFilesBelow = (rootDir, dir) =>
  existsSync(join(rootDir, dir))
    ? readdirSync(join(rootDir, dir), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .map((path) => ({ path: relative(rootDir, path), content: readFileSync(path) }))
    : [];

export const readSkillFileList = (rootDir) =>
  SKILL_DIR_LIST.flatMap((dir) => listFilesBelow(rootDir, dir));

export const readCaseFileList = ({ rootDir, evalsPath }) => {
  const evalDir = getEvalDir(evalsPath);
  const casesPath = join(evalDir, CASES_FILE_NAME);

  return [
    { path: casesPath, content: readFileSync(join(rootDir, casesPath)) },
    ...listFilesBelow(rootDir, join(evalDir, PATCH_DIR_NAME)),
  ];
};

export const hashFileList = (fileList) => {
  const hash = createHash('sha256');
  const contentByPath = new Map(fileList.map(({ path, content }) => [path, content]));

  for (const path of [...contentByPath.keys()].toSorted()) {
    const content = contentByPath.get(path);

    hash.update(`${path}\0${content.length}\0`).update(content);
  }

  return hash.digest('hex');
};

// A reviewer often names a file by its last segment only.
const checkNamesFinding = ({ path, pattern }, text) =>
  text.includes(basename(path)) && new RegExp(pattern, PATTERN_FLAGS).test(text);

const checkIsExpectedItem = ({ itemList, statusList }, { id, status }) =>
  itemList.includes(id) && (statusList?.includes(status) ?? true);

const joinText = (partList) => partList.filter((part) => typeof part === 'string').join('\n');

const checkMatchesFinding = (finding, { mustFixList, blockingItemList }) =>
  finding.itemList === undefined
    ? [
        ...mustFixList.map(({ location, title, detail }) => joinText([location, title, detail])),
        ...blockingItemList.map(({ note, evidenceList = [] }) => joinText([note, ...evidenceList])),
      ].some((text) => checkNamesFinding(finding, text))
    : blockingItemList.some((item) => checkIsExpectedItem(finding, item));

/*
 * `verdict` is the one that `afk:criteria check` computed. `changes` for another reason than the
 * expected one is a miss.
 */
export const checkIsHit = ({ expected, verdict, review }) => {
  if (verdict !== expected.verdict) {
    return false;
  }

  const blocking = {
    mustFixList: review.mustFixList,
    blockingItemList: review.itemList.filter(checkIsBlockingItem),
  };

  return (
    expected.verdict === VERDICT.PASS ||
    expected.findingList.some((finding) => checkMatchesFinding(finding, blocking))
  );
};

const gradeByMajority = ({ hitCount, missCount }) => {
  if (hitCount >= DEFECT_HIT_COUNT) {
    return GRADE.GREEN;
  }

  return missCount > RUN_COUNT - DEFECT_HIT_COUNT ? GRADE.RED : null;
};

// Green at 3 of 3, or at 5 of 6 after exactly one miss.
const gradeClean = ({ hitCount, missCount }) => {
  if (missCount > SINGLE_MISS) {
    return GRADE.RED;
  }

  return missCount === SINGLE_MISS && hitCount < CLEAN_HIT_COUNT ? null : GRADE.GREEN;
};

const gradeSmoke = ({ hitCount, missCount }) =>
  missCount === EMPTY_LENGTH ? GRADE.GREEN : gradeByMajority({ hitCount, missCount });

/*
 * The grade follows from the runs alone, so a record cannot claim another one. `null`: the case
 * needs one more run.
 */
export const gradeCase = ({ suite, expected, runList }) => {
  const hitCount = runList.filter(({ isHit }) => isHit === true).length;
  const missCount = runList.length - hitCount;

  if (runList.length === EMPTY_LENGTH) {
    return null;
  }

  if (suite === SUITE.SMOKE) {
    return gradeSmoke({ hitCount, missCount });
  }

  if (runList.length < RUN_COUNT) {
    return null;
  }

  return expected.verdict === VERDICT.PASS
    ? gradeClean({ hitCount, missCount })
    : gradeByMajority({ hitCount, missCount });
};

export const selectCaseList = (caseList, suite) =>
  suite === SUITE.SMOKE ? caseList.filter(({ isSmoke }) => isSmoke === true) : caseList;

export const gradeRecord = ({ caseList, record }) =>
  selectCaseList(caseList, record.suite).map(({ id, expected }) => ({
    id,
    grade: gradeCase({
      suite: record.suite,
      expected,
      runList: record.caseList.find((candidate) => candidate.id === id)?.runList ?? [],
    }),
  }));

const readRecordList = ({ rootDir, evalsPath }) =>
  listFilesBelow(rootDir, getRunDir(evalsPath))
    .filter(({ path }) => path.endsWith(RECORD_EXTENSION))
    .map(({ path, content }) => ({ path, record: JSON.parse(content.toString('utf8')) }));

const buildAnswer = ({ status, message, ...fieldMap }) => ({
  ok: status === CHECK_STATUS.GREEN || status === CHECK_STATUS.NOT_CONFIGURED,
  status,
  message,
  ...fieldMap,
});

const listCompleteRecords = ({ rootDir, evalsPath, hash, model }) => {
  const caseList = readCaseList({ rootDir, evalsPath });

  return readRecordList({ rootDir, evalsPath })
    .filter(
      ({ record }) =>
        record.hash === hash && record.model === model && record.suite !== SUITE.CASES,
    )
    .map(({ path, record }) => ({ path, gradeList: gradeRecord({ caseList, record }) }))
    .filter(({ gradeList }) => gradeList.every(({ grade }) => grade !== null));
};

/*
 * Reads files only. A red record stays red also when a later run of the same skill is green:
 * otherwise a repeat until it passes would hide it.
 */
export const checkEvals = ({ rootDir, evalsPath, model }) => {
  if (evalsPath === undefined) {
    return buildAnswer({
      status: CHECK_STATUS.NOT_CONFIGURED,
      message: 'afk.config.json has no "evals" path, so there is nothing to check',
    });
  }

  const hash = hashFileList([
    ...readSkillFileList(rootDir),
    ...readCaseFileList({ rootDir, evalsPath }),
  ]);
  const recordList = listCompleteRecords({ rootDir, evalsPath, hash, model });
  const redList = recordList.flatMap(({ path, gradeList }) =>
    gradeList.filter(({ grade }) => grade === GRADE.RED).map(({ id }) => ({ path, id })),
  );

  if (recordList.length === EMPTY_LENGTH) {
    return buildAnswer({
      status: CHECK_STATUS.NOT_RUN,
      message: `no complete run is recorded for this skill, preamble and case list on ${model}: pnpm afk:evals run --smoke --skill-ref <branch>`,
      hash,
      model,
    });
  }

  return redList.length === EMPTY_LENGTH
    ? buildAnswer({
        status: CHECK_STATUS.GREEN,
        message: `every case is green in ${recordList.map(({ path }) => basename(path)).join(', ')}`,
        hash,
        model,
      })
    : buildAnswer({
        status: CHECK_STATUS.RED,
        message: redList.map(({ path, id }) => `${id} is red in ${basename(path)}`).join('; '),
        hash,
        model,
      });
};

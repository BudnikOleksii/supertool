import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';

import { EMPTY_LENGTH, NEXT_INDEX_OFFSET, NOT_FOUND_INDEX } from '../ops/changed-areas.mjs';
import { createUsageError, EXIT_CODE, runCli } from './cli.mjs';
import { REPO_ROOT } from './config.mjs';
import { FIRST_INDEX } from './constants.mjs';

const SPECS_DIR = join('docs', 'specs');
const CHANGES_DIR = join('docs', 'changes');
const ARCHIVE_DIR_NAME = 'archive';
const SPEC_FILE_NAME = 'spec.md';
const TASKS_FILE_NAME = 'tasks.md';
// Change folders written before T-123 hold the line "No behaviour change" here.
const LEGACY_PROPOSAL_FILE_NAME = 'proposal.md';
const NO_BEHAVIOUR_CHANGE_PATTERN = /^\s*No behaviour change\.?\s*$/m;
const CHANGE_DIR_NAME_PATTERN = /^\d+-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CAPABILITY_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TITLE_PATTERN = /^# \S/;
const REQUIREMENT_HEADING_PATTERN = /^### Requirement: (?<name>\S.*)$/;
const SCENARIO_HEADING_PATTERN = /^#### Scenario: (?<name>\S.*)$/;
const SECTION_HEADING_PATTERN = /^## (?<name>.+)$/;
const NORMATIVE_KEYWORD_PATTERN = /\bSHALL\b/;
const STEP_PATTERN = /^- (?<step>GIVEN|WHEN|THEN|AND) \S/;
const REQUIRED_STEP_LIST = ['GIVEN', 'WHEN', 'THEN'];
const DELTA_SECTION_LIST = ['ADDED Requirements', 'MODIFIED Requirements', 'REMOVED Requirements'];
const REMOVED_SECTION = 'REMOVED Requirements';

const splitSectionList = (text) => {
  const sectionList = [];
  let current = { name: null, lineList: [] };

  for (const line of text.split('\n')) {
    const heading = SECTION_HEADING_PATTERN.exec(line);

    if (heading === null) {
      current.lineList.push(line);
    } else {
      sectionList.push(current);
      current = { name: heading.groups.name.trim(), lineList: [] };
    }
  }

  return [...sectionList, current];
};

const splitBlockList = (lineList, headingPattern) => {
  const blockList = [];
  let current = null;

  for (const line of lineList) {
    const heading = headingPattern.exec(line);

    if (heading !== null) {
      current = { name: heading.groups.name.trim(), lineList: [] };
      blockList.push(current);
    } else if (current !== null) {
      current.lineList.push(line);
    }
  }

  return blockList;
};

const checkScenario = (scenario, requirementName) => {
  const stepList = scenario.lineList
    .map((line) => STEP_PATTERN.exec(line.trim())?.groups.step)
    .filter((step) => step !== undefined && step !== 'AND');
  const collapsedStepList = stepList.filter(
    (step, index) => step !== stepList[index - NEXT_INDEX_OFFSET],
  );
  const hasStepsInOrder = collapsedStepList.join(' ') === REQUIRED_STEP_LIST.join(' ');

  if (!hasStepsInOrder) {
    return [
      `Requirement "${requirementName}", scenario "${scenario.name}": needs "- GIVEN", "- WHEN" and "- THEN" steps in that order`,
    ];
  }

  return [];
};

const checkRequirementBody = ({ name, lineList }) => {
  const problemList = [];
  const scenarioStartIndex = lineList.findIndex((line) => SCENARIO_HEADING_PATTERN.test(line));
  const statementLineList =
    scenarioStartIndex === NOT_FOUND_INDEX
      ? lineList
      : lineList.slice(FIRST_INDEX, scenarioStartIndex);
  const scenarioList = splitBlockList(lineList, SCENARIO_HEADING_PATTERN);

  if (!NORMATIVE_KEYWORD_PATTERN.test(statementLineList.join('\n'))) {
    problemList.push(`Requirement "${name}": the statement must use SHALL`);
  }

  if (scenarioList.length === EMPTY_LENGTH) {
    problemList.push(`Requirement "${name}": needs at least one "#### Scenario:"`);
  }

  return [...problemList, ...scenarioList.flatMap((scenario) => checkScenario(scenario, name))];
};

const checkRequirementList = (lineList, { requiresBody }) => {
  const requirementList = splitBlockList(lineList, REQUIREMENT_HEADING_PATTERN);
  const nameList = requirementList.map((requirement) => requirement.name);
  const repeatedNameSet = new Set(
    nameList.filter((item, index) => nameList.indexOf(item) !== index),
  );

  return {
    requirementCount: requirementList.length,
    problemList: [
      ...[...repeatedNameSet].map((name) => `Requirement "${name}" is declared more than once`),
      ...(requiresBody ? requirementList.flatMap(checkRequirementBody) : []),
    ],
  };
};

const checkSpecIntroduction = (sectionList) => {
  const problemList = [];
  const [{ lineList: preambleLineList }] = sectionList;
  const preamble = preambleLineList.find((line) => line.trim() !== '');
  const purpose = sectionList.find((section) => section.name === 'Purpose');

  if (preamble === undefined || !TITLE_PATTERN.test(preamble)) {
    problemList.push('The file must start with a "# <Capability>" title');
  }

  if (purpose === undefined || purpose.lineList.join('').trim() === '') {
    problemList.push('"## Purpose" is missing or empty');
  }

  return problemList;
};

export const checkLivingSpec = (text) => {
  const sectionList = splitSectionList(text);
  const problemList = checkSpecIntroduction(sectionList);
  const requirements = sectionList.find((section) => section.name === 'Requirements');

  if (requirements === undefined) {
    return [...problemList, '"## Requirements" is missing'];
  }

  const { requirementCount, problemList: requirementProblemList } = checkRequirementList(
    requirements.lineList,
    { requiresBody: true },
  );

  if (requirementCount === EMPTY_LENGTH) {
    problemList.push('"## Requirements" needs at least one "### Requirement:"');
  }

  return [...problemList, ...requirementProblemList];
};

export const checkDeltaSpec = (text) => {
  const problemList = [];
  const deltaSectionList = splitSectionList(text).filter((section) =>
    DELTA_SECTION_LIST.includes(section.name),
  );

  if (deltaSectionList.length === EMPTY_LENGTH) {
    return [
      `A delta needs at least one of: ${DELTA_SECTION_LIST.map((name) => `"## ${name}"`).join(', ')}`,
    ];
  }

  for (const section of deltaSectionList) {
    const { requirementCount, problemList: requirementProblemList } = checkRequirementList(
      section.lineList,
      { requiresBody: section.name !== REMOVED_SECTION },
    );

    if (requirementCount === EMPTY_LENGTH) {
      problemList.push(`"## ${section.name}" needs at least one "### Requirement:"`);
    }

    problemList.push(...requirementProblemList.map((problem) => `${section.name}: ${problem}`));
  }

  return problemList;
};

const listDirNameList = (dirPath) => {
  if (!existsSync(dirPath)) {
    return [];
  }

  return readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
};

const checkSpecFile = ({ rootDir, filePath, check }) => {
  const displayPath = relative(rootDir, filePath);

  if (!existsSync(filePath)) {
    return [{ file: displayPath, problem: 'file is missing' }];
  }

  return check(readFileSync(filePath, 'utf8')).map((problem) => ({ file: displayPath, problem }));
};

const checkCapabilityName = ({ rootDir, dirPath, name }) => {
  if (CAPABILITY_NAME_PATTERN.test(name)) {
    return [];
  }

  return [
    { file: relative(rootDir, join(dirPath, name)), problem: 'capability names are kebab-case' },
  ];
};

const checkDeclaresNoBehaviourChange = (changeDir) =>
  [TASKS_FILE_NAME, LEGACY_PROPOSAL_FILE_NAME]
    .map((fileName) => join(changeDir, fileName))
    .some(
      (filePath) =>
        existsSync(filePath) && NO_BEHAVIOUR_CHANGE_PATTERN.test(readFileSync(filePath, 'utf8')),
    );

const checkCapabilityList = ({ rootDir, dirPath, capabilityList, check }) =>
  capabilityList.flatMap((capability) => [
    ...checkCapabilityName({ rootDir, dirPath, name: capability }),
    ...checkSpecFile({ rootDir, filePath: join(dirPath, capability, SPEC_FILE_NAME), check }),
  ]);

const checkChangeDirName = ({ displayDir, name }) =>
  CHANGE_DIR_NAME_PATTERN.test(name)
    ? []
    : [{ file: displayDir, problem: 'change folders are named <issue>-<slug>' }];

const checkChangeDir = ({ rootDir, changeDir, name }) => {
  const displayDir = relative(rootDir, changeDir);
  const dirPath = join(changeDir, 'specs');
  const capabilityList = listDirNameList(dirPath);

  const problemList = checkChangeDirName({ displayDir, name });

  if (!existsSync(join(changeDir, TASKS_FILE_NAME))) {
    problemList.push({ file: join(displayDir, TASKS_FILE_NAME), problem: 'file is missing' });
  }

  if (capabilityList.length === EMPTY_LENGTH && !checkDeclaresNoBehaviourChange(changeDir)) {
    problemList.push({
      file: displayDir,
      problem: `needs a delta in specs/<capability>/${SPEC_FILE_NAME} or the line "No behaviour change" in ${TASKS_FILE_NAME}`,
    });
  }

  return [
    ...problemList,
    ...checkCapabilityList({ rootDir, dirPath, capabilityList, check: checkDeltaSpec }),
  ];
};

export const checkSpecTree = (rootDir = REPO_ROOT) => {
  const specsDir = join(rootDir, SPECS_DIR);
  const changesDir = join(rootDir, CHANGES_DIR);
  const capabilityList = listDirNameList(specsDir);
  const changeList = listDirNameList(changesDir).filter((name) => name !== ARCHIVE_DIR_NAME);
  const problemList = [
    ...checkCapabilityList({
      rootDir,
      dirPath: specsDir,
      capabilityList,
      check: checkLivingSpec,
    }),
    ...changeList.flatMap((name) =>
      checkChangeDir({ rootDir, changeDir: join(changesDir, name), name }),
    ),
  ];

  return {
    ok: problemList.length === EMPTY_LENGTH,
    specCount: capabilityList.length,
    changeCount: changeList.length,
    problemList,
  };
};

export const main = async (argList) => {
  const { positionals } = parseArgs({ args: argList, allowPositionals: true });
  const [command] = positionals;

  if (command !== 'check') {
    throw createUsageError('usage: specs.mjs check');
  }

  const result = checkSpecTree();

  return { output: result, exitCode: result.ok ? EXIT_CODE.OK : EXIT_CODE.REFUSED };
};

if (import.meta.main) {
  await runCli(main);
}

import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { exit, stderr, stdout } from 'node:process';

const BUDGET_PATH = 'scripts/ai-setup-budget.json';
const LOCK_PATH = 'skills-lock.json';
const WORKFLOW_PATH = '.github/workflows/ci.yml';
const SKILLS_DIRECTORY = '.claude/skills';
const ROOT_DIRECTORY = '.';
const AGENTS_FILE_NAME = 'AGENTS.md';
const CLAUDE_FILE_NAME = 'CLAUDE.md';
const ROOT_FILE_LIST = [AGENTS_FILE_NAME, CLAUDE_FILE_NAME];
const PAIR_IMPORT = `@${AGENTS_FILE_NAME}`;
const REQUIRED_SKILL_KEY_LIST = ['name', 'description'];

// Paths that an instruction file may name although no listed file has them. Matched exactly.
const EXCEPTION_LIST = [
  { path: 'apps/api/openapi.json', reason: 'git-ignored output of the API build' },
  { path: 'apps/api/node_modules/.tmp/', reason: 'git-ignored directory of an API test' },
  {
    path: 'docs/product/prds/',
    reason: 'the directory of the PRDs; a repository without a PRD does not have it',
  },
  { path: '.afk/', reason: 'git-ignored working directory of the afk roles' },
  { path: '.afk/gates/', reason: 'git-ignored logs of pnpm gates' },
  { path: '.afk/scratch/', reason: 'git-ignored working directory of the afk roles' },
  { path: '.afk/tick/pr-body.md', reason: 'git-ignored file of an afk tick' },
  { path: '.auth/operator.json', reason: 'git-ignored session of the e2e suite' },
  { path: '.playwright-cli/', reason: 'git-ignored output of playwright-cli' },
  { path: 'node_modules/next/dist/docs/', reason: 'part of the installed Next.js package' },
  { path: 'types/', reason: 'a directory name that the slice rules forbid' },
  {
    path: '.claude/skills/vercel-composition-patterns/rules/area-description.md',
    reason: 'example file name in the README of a third-party skill, vendored byte for byte',
  },
];

const SKILL_FILE_PATTERN = /^\.claude\/skills\/[^/]+\/SKILL\.md$/u;
const SKILL_DIRECTORY_PATTERN = /^\.claude\/skills\/(?<name>[^/]+)\//u;
const SKILL_MARKDOWN_PATTERN = /^\.claude\/skills\/[^/]+\/.+\.md$/u;
const COMMAND_FILE_PATTERN = /^\.claude\/commands\/[^/]+\.md$/u;
const AGENT_FILE_PATTERN = /^\.claude\/agents\/[^/]+\.md$/u;
const DESCRIPTION_FILE_PATTERN_LIST = [
  SKILL_FILE_PATTERN,
  COMMAND_FILE_PATTERN,
  AGENT_FILE_PATTERN,
];
const AGENTS_FILE_PATTERN = /(?:^|\/)AGENTS\.md$/u;
const INSTRUCTION_FILE_PATTERN_LIST = [
  /(?:^|\/)(?:AGENTS|CLAUDE)\.md$/u,
  /^\.claude\/rules\/[^/]+\.md$/u,
  SKILL_MARKDOWN_PATTERN,
  COMMAND_FILE_PATTERN,
  AGENT_FILE_PATTERN,
  /^docs\/ai\/knowledge\/[^/]+\.md$/u,
];

const PARENT_SEGMENT = '..';
const CURRENT_SEGMENT = '.';

const FRONTMATTER_PATTERN = /^---\r?\n(?<source>[\s\S]*?)\r?\n---(?:\r?\n|$)/u;
const FRONTMATTER_KEY_PATTERN = /^(?<key>[\w-]+):(?:\s+(?<value>.*))?$/u;
const BLOCK_SCALAR_PATTERN = /^[>|][+-]?$/u;
const FENCE_PATTERN = /^\s*(?<fence>`{3,}|~{3,})(?<info>.*)$/u;
const CODE_SPAN_PATTERN = /(?<!`)(?<ticks>`+)(?!`)(?<code>.+?)(?<!`)\k<ticks>(?!`)/gu;
const LINK_PATTERN =
  /\]\(\s*(?<target><[^<>]*>|(?:[^\s()<>`]|\([^\s()<>`]*\))+)(?:\s+["'(][^)]*)?\s*\)/gu;
const LINK_DEFINITION_PATTERN =
  /^[\s>]*\[(?!\^)[^\]]+\]:\s*(?<target><[^<>]*>|[^\s<>]+)(?:\s+["'(].*)?\s*$/gu;
const ANGLE_BRACKET_PATTERN = /^<|>$/gu;
const IMPORT_PATTERN = /(?:^|\s)@(?<target>[^\s`]+)/gu;
const TRAILING_PUNCTUATION_PATTERN = /[.,;:!?)]+$/u;
const URL_SCHEME_PATTERN = /^(?:[a-z][a-z\d+-]*:|\/\/)/iu;
// The last alternative is a template placeholder such as `__slice__`.
const NOT_A_PATH_PATTERN = /[\s<>*…{}$=]|\.\.\.|__[a-z][a-z\d-]*__/iu;
const IMPORT_EXTENSION_PATTERN = /\.[a-z][a-z\d]*$/iu;
const EXTENSION_PATTERN = /\.[a-z\d]+$/iu;
const LINE_SUFFIX_PATTERN = /:\d+$/u;
const TRAILING_SLASH_PATTERN = /\/+$/u;

const CI_TAG_PATTERN = /\[ci:(?<name>[^\]]*)\]/gu;
const CI_TAG_PLACEHOLDER = '[ci: <job>]';
const TOP_LEVEL_KEY_PATTERN = /^[^\s#]/u;
const JOBS_KEY_PATTERN = /^jobs:/u;
const JOB_KEY_PATTERN = /^ {2}(?<name>[\w-]+):(?:\s|$)/u;

const LARGEST_PART_LIMIT = 5;
const EMPTY_LENGTH = 0;
const FIRST_INDEX = 0;
const LAST_INDEX = -1;
const NOT_FOUND_INDEX = -1;
const NEXT_OFFSET = 1;
const FIRST_LINE_NUMBER = 1;
const FAILURE_EXIT_CODE = 1;

const runGitList = (argumentList) =>
  execFileSync('git', ['ls-files', '-z', ...argumentList], { encoding: 'utf8' })
    .split('\0')
    .filter((path) => path !== '');

const collectFileList = () => {
  const deletedPathSet = new Set(runGitList(['--deleted']));

  return [...new Set(runGitList(['--cached', '--others', '--exclude-standard']))]
    .filter((path) => !deletedPathSet.has(path))
    .toSorted();
};

const collectParentDirectoryList = (path) => {
  const directory = posix.dirname(path);

  return directory === ROOT_DIRECTORY
    ? [ROOT_DIRECTORY]
    : [directory, ...collectParentDirectoryList(directory)];
};

const fileList = collectFileList();
const existingPathSet = new Set([
  ...fileList,
  ...fileList.flatMap((path) => collectParentDirectoryList(path)),
]);

const normalizePath = (path) => posix.normalize(path).replace(TRAILING_SLASH_PATTERN, '');

const extensionSet = new Set(
  fileList.map((path) => posix.extname(path)).filter((extension) => extension !== ''),
);

const exceptionPathSet = new Set(EXCEPTION_LIST.map(({ path }) => normalizePath(path)));

const checkIsAlive = (path) => {
  const normalizedPath = normalizePath(path);

  return existingPathSet.has(normalizedPath) || exceptionPathSet.has(normalizedPath);
};

const filterFileList = (patternList) =>
  fileList.filter((path) => patternList.some((pattern) => pattern.test(path)));

const readText = (path) => readFileSync(path, 'utf8');

const formatErrorMessage = (error) => error.message.replaceAll(/\s+/gu, ' ').trim();

const readJson = (path) => {
  if (!existsSync(path)) {
    return { problemList: [`${path}: file is missing`] };
  }

  try {
    return { value: JSON.parse(readText(path)), problemList: [] };
  } catch (error) {
    return { problemList: [`${path}: ${formatErrorMessage(error)}`] };
  }
};

const parseScalar = (source) => {
  if (source.startsWith("'") && source.endsWith("'")) {
    return source.replaceAll(/^'|'$/gu, '').replaceAll("''", "'");
  }

  if (source.startsWith('"') && source.endsWith('"')) {
    return source.replaceAll(/^"|"$/gu, '').replaceAll(/\\(?<character>["\\])/gu, '$<character>');
  }

  return source;
};

const collectFrontmatterEntryList = (source) => {
  const entryList = [];

  for (const line of source.split(/\r?\n/u)) {
    const match = FRONTMATTER_KEY_PATTERN.exec(line);

    if (match === null) {
      entryList.at(LAST_INDEX)?.partList.push(line.trim());
    } else {
      const { key, value = '' } = match.groups;

      entryList.push({ key, partList: [value.trim().replace(BLOCK_SCALAR_PATTERN, '')] });
    }
  }

  return entryList;
};

const parseFrontmatter = (text) =>
  new Map(
    collectFrontmatterEntryList(FRONTMATTER_PATTERN.exec(text)?.groups.source ?? '').map(
      ({ key, partList }) => [key, parseScalar(partList.filter((part) => part !== '').join(' '))],
    ),
  );

const readFrontmatterValue = (path, key) => parseFrontmatter(readText(path)).get(key) ?? '';

const collectBudgetPartList = () =>
  [
    ...ROOT_FILE_LIST.filter((path) => existingPathSet.has(path)).map((path) => ({
      path,
      text: readText(path),
    })),
    ...filterFileList(DESCRIPTION_FILE_PATTERN_LIST).map((path) => ({
      path,
      text: readFrontmatterValue(path, 'description'),
    })),
  ].map(({ path, text }) => ({ path, size: Buffer.byteLength(text) }));

const formatLargestPartList = (partList) =>
  partList
    .toSorted((first, second) => second.size - first.size)
    .slice(FIRST_INDEX, LARGEST_PART_LIMIT)
    .map(({ path, size }) => `${path} ${size}`)
    .join(', ');

const readBudget = () => {
  const { value, problemList } = readJson(BUDGET_PATH);

  if (problemList.length > EMPTY_LENGTH) {
    return { problemList };
  }

  if (typeof value?.maxBytes !== 'number') {
    return { problemList: [`${BUDGET_PATH}: "maxBytes" must be a number`] };
  }

  return { maxBytes: value.maxBytes, problemList: [] };
};

const checkBudget = ({ budget, partList, total }) => {
  if (budget.maxBytes === undefined || total <= budget.maxBytes) {
    return budget.problemList;
  }

  return [
    `${BUDGET_PATH}: the AI setup has ${total} bytes, the budget is ${budget.maxBytes}; largest parts: ${formatLargestPartList(partList)}`,
  ];
};

const getNextFence = ({ line, openFence }) => {
  const { fence = '', info = '' } = FENCE_PATTERN.exec(line)?.groups ?? {};

  if (openFence === '') {
    return info.includes('`') ? '' : fence;
  }

  return fence.startsWith(openFence) && info.trim() === '' ? '' : openFence;
};

const collectProseLineList = (text) => {
  const proseLineList = [];
  let openFence = '';

  for (const [index, line] of text.split('\n').entries()) {
    const nextFence = getNextFence({ line, openFence });

    if (openFence === '' && nextFence === '') {
      proseLineList.push({ line, lineNumber: index + FIRST_LINE_NUMBER });
    }

    openFence = nextFence;
  }

  return proseLineList;
};

const collectImportList = ({ prose, directory }) =>
  [...prose.matchAll(IMPORT_PATTERN)]
    .map((match) => match.groups.target.replace(TRAILING_PUNCTUATION_PATTERN, ''))
    .filter((path) => IMPORT_EXTENSION_PATTERN.test(path) && !NOT_A_PATH_PATTERN.test(path))
    .map((path) => ({ path, candidateList: [posix.join(directory, path)] }));

const collectLinkList = ({ prose, directory }) =>
  [...prose.matchAll(LINK_PATTERN), ...prose.matchAll(LINK_DEFINITION_PATTERN)]
    .map((match) => match.groups.target.replaceAll(ANGLE_BRACKET_PATTERN, ''))
    .filter((target) => !URL_SCHEME_PATTERN.test(target) && !NOT_A_PATH_PATTERN.test(target))
    .map((target) => target.replace(/#.*$/u, ''))
    .filter((path) => path !== '')
    .map((path) => ({ path, candidateList: [posix.join(directory, path)] }));

const checkIsPackagePath = ({ target, directory }) => {
  const [firstSegment] = target.split('/');

  return (
    existingPathSet.has(posix.join(directory, firstSegment)) &&
    (firstSegment === 'src' || target.endsWith('/') || EXTENSION_PATTERN.test(target))
  );
};

// An extension that no file of the repository has is part of a name: the import `./types.gen`.
const checkHasFileExtension = (target) => extensionSet.has(posix.extname(target));

const collectRelativeCandidateList = ({ target, directory, firstSegment }) =>
  firstSegment === PARENT_SEGMENT || target.endsWith('/') || checkHasFileExtension(target)
    ? [posix.join(directory, target)]
    : [];

// The first segment is neither in the root nor next to the file: a short name such as
// `ui/ExportMenu.tsx`, which must be the end of a real path, or a path whose directory is gone.
// Without an extension or a trailing slash it looks the same as a branch, a package or a lint rule.
const collectShortPathCandidateList = ({ target, firstSegment }) => {
  const isPath = firstSegment === 'src' || target.endsWith('/') || checkHasFileExtension(target);

  if (!isPath || firstSegment.startsWith('@') || URL_SCHEME_PATTERN.test(target)) {
    return [];
  }

  const pathEnding = `/${normalizePath(target)}`;

  return [target, ...[...existingPathSet].filter((path) => path.endsWith(pathEnding))];
};

const collectCodePathCandidateList = ({ path, directory }) => {
  const [firstSegment] = path.split('/');
  const target = path.replace(LINE_SUFFIX_PATTERN, '');

  if (firstSegment === '') {
    return [];
  }

  if (firstSegment === CURRENT_SEGMENT || firstSegment === PARENT_SEGMENT) {
    return collectRelativeCandidateList({ target, directory, firstSegment });
  }

  const isInRoot = existingPathSet.has(firstSegment);

  if (!isInRoot && !existingPathSet.has(posix.join(directory, firstSegment))) {
    return collectShortPathCandidateList({ target, firstSegment });
  }

  return [
    ...(isInRoot ? [target] : []),
    ...(checkIsPackagePath({ target, directory }) ? [posix.join(directory, target)] : []),
  ];
};

const collectCodePathList = ({ line, directory }) =>
  [...line.matchAll(CODE_SPAN_PATTERN)]
    .map((match) => match.groups.code.trim())
    .filter((code) => code.includes('/') && !NOT_A_PATH_PATTERN.test(code))
    .map((path) => ({
      path,
      candidateList: collectCodePathCandidateList({ path, directory }),
    }))
    .filter(({ candidateList }) => candidateList.length > EMPTY_LENGTH);

const collectReferenceList = ({ line, directory }) => {
  const prose = line.replaceAll(CODE_SPAN_PATTERN, (span) => '`'.repeat(span.length));

  return [
    ...collectImportList({ prose, directory }),
    ...collectLinkList({ prose, directory }),
    ...collectCodePathList({ line, directory }),
  ];
};

const checkReferenceList = (filePath) => {
  const directory = posix.dirname(filePath);

  return collectProseLineList(readText(filePath)).flatMap(({ line, lineNumber }) =>
    collectReferenceList({ line, directory })
      .filter(({ candidateList }) => !candidateList.some((path) => checkIsAlive(path)))
      .map(({ path }) => `${filePath}:${lineNumber}: dead reference ${path}`),
  );
};

// The CI job installs no dependencies, so there is no YAML parser here.
const collectJobNameList = (source) => {
  const lineList = source.split(/\r?\n/u);
  const jobsIndex = lineList.findIndex((line) => JOBS_KEY_PATTERN.test(line));

  if (jobsIndex === NOT_FOUND_INDEX) {
    throw new Error('no top-level "jobs:"');
  }

  const followingLineList = lineList.slice(jobsIndex + NEXT_OFFSET);
  const endIndex = followingLineList.findIndex((line) => TOP_LEVEL_KEY_PATTERN.test(line));
  const jobNameList = followingLineList
    .slice(FIRST_INDEX, endIndex === NOT_FOUND_INDEX ? undefined : endIndex)
    .map((line) => JOB_KEY_PATTERN.exec(line)?.groups.name)
    .filter((name) => name !== undefined);

  if (jobNameList.length === EMPTY_LENGTH) {
    throw new Error('no job under "jobs:"');
  }

  return jobNameList;
};

const readJobNameList = () => {
  if (!existsSync(WORKFLOW_PATH)) {
    return { problemList: [`${WORKFLOW_PATH}: file is missing`] };
  }

  try {
    return { jobNameList: collectJobNameList(readText(WORKFLOW_PATH)), problemList: [] };
  } catch (error) {
    return { problemList: [`${WORKFLOW_PATH}: ${formatErrorMessage(error)}`] };
  }
};

const collectCiTagNameList = (line) =>
  [...line.matchAll(CI_TAG_PATTERN)]
    .filter(([tag]) => tag !== CI_TAG_PLACEHOLDER)
    .map((match) => match.groups.name.trim());

const checkCiTagList = () => {
  const { jobNameList, problemList } = readJobNameList();

  if (jobNameList === undefined) {
    return problemList;
  }

  return filterFileList([AGENTS_FILE_PATTERN]).flatMap((filePath) =>
    collectProseLineList(readText(filePath)).flatMap(({ line, lineNumber }) =>
      collectCiTagNameList(line)
        .filter((name) => !jobNameList.includes(name))
        .map((name) => `${filePath}:${lineNumber}: no job ${name} in ${WORKFLOW_PATH}`),
    ),
  );
};

const checkPair = (agentsPath) => {
  const claudePath = posix.join(posix.dirname(agentsPath), CLAUDE_FILE_NAME);

  if (!existingPathSet.has(claudePath)) {
    return [`${agentsPath}: ${claudePath} is missing`];
  }

  return readText(claudePath).trim() === PAIR_IMPORT
    ? []
    : [`${claudePath}: the only content must be ${PAIR_IMPORT}`];
};

const checkPairList = () =>
  fileList
    .filter((path) => path.endsWith(`/${AGENTS_FILE_NAME}`))
    .flatMap((path) => checkPair(path));

const skillNameList = [
  ...new Set(
    fileList
      .map((path) => SKILL_DIRECTORY_PATTERN.exec(path)?.groups.name)
      .filter((name) => name !== undefined),
  ),
];

const checkSkillFrontmatter = (skillName) => {
  const directory = `${SKILLS_DIRECTORY}/${skillName}`;
  const skillPath = `${directory}/SKILL.md`;

  if (!existingPathSet.has(skillPath)) {
    return [`${directory}: SKILL.md is missing`];
  }

  return REQUIRED_SKILL_KEY_LIST.filter((key) => readFrontmatterValue(skillPath, key) === '').map(
    (key) => `${skillPath}: frontmatter has no ${key}`,
  );
};

const checkSkillsLock = () => {
  const { value, problemList } = readJson(LOCK_PATH);

  if (problemList.length > EMPTY_LENGTH) {
    return problemList;
  }

  const skills = value?.skills;

  if (typeof skills !== 'object' || skills === null || Array.isArray(skills)) {
    return [`${LOCK_PATH}: "skills" must be an object`];
  }

  const entryNameList = Object.keys(skills);

  return [
    ...skillNameList
      .filter((name) => !entryNameList.includes(name))
      .map((name) => `${LOCK_PATH}: no entry for the skill ${name}`),
    ...entryNameList
      .filter((name) => !skillNameList.includes(name))
      .map((name) => `${LOCK_PATH}: the entry ${name} has no skill directory`),
  ];
};

const partList = collectBudgetPartList();
const total = partList.reduce((sum, { size }) => sum + size, EMPTY_LENGTH);
const budget = readBudget();
const problemList = [
  ...checkBudget({ budget, partList, total }),
  ...filterFileList(INSTRUCTION_FILE_PATTERN_LIST).flatMap((path) => checkReferenceList(path)),
  ...checkCiTagList(),
  ...checkPairList(),
  ...skillNameList.flatMap((name) => checkSkillFrontmatter(name)),
  ...checkSkillsLock(),
];

if (problemList.length > EMPTY_LENGTH) {
  stderr.write('AI setup check failed:\n');

  for (const problem of problemList) {
    stderr.write(`  ${problem}\n`);
  }

  exit(FAILURE_EXIT_CODE);
}

stdout.write(`AI setup OK: ${total} of ${budget.maxBytes} bytes\n`);

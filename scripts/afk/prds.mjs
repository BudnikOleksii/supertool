import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, createUsageError, EXIT_CODE, parseItemNumber, runCli } from './cli.mjs';
import { REPO_ROOT } from './config.mjs';
import { FIRST_INDEX } from './constants.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { checkIsTrustedLogin } from './markers.mjs';
import { ITEM_KIND, getItemKind, parseStoryItemList } from './requirements.mjs';
import { parseBlockerNumberList } from './unblock.mjs';

export const PRDS_DIR = 'docs/product/prds';
export const INVALID_PRD_CODE = 'invalid-prd';

const PRD_PATH_PREFIX = `${PRDS_DIR}/`;
const PRD_FILE_NAME = 'prd.md';
const SINGLE_PRD_COUNT = 1;
const REMOVED_STATUS = 'removed';
const PRD_NAME_PATTERN = /^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STORY_PATH_PATTERN = /^stories\/(?<id>\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const TITLE_PATTERN = /^# (?<title>\S.*)$/;
const SECTION_PATTERN = /^## (?<name>\S.*?)\s*$/gm;
const DEPENDENCY_LINE_PATTERN = /^Depends on: *(?<ids>\S.*)$/gm;
/*
 * What a person would read as a dependency: a list item, bold text, another case, no colon. The name
 * of a story file has to follow, because a behaviour can start with the same words.
 */
const DEPENDENCY_LIKE_LINE_PATTERN =
  /^[ \t>*_-]*(?:\d+[.)][ \t]+)?[*_]*depends on\b[ \t:*_`]*(?:(?:the )?stor(?:y|ies)[ \t:`]+)?(?:\S*\/)?\d{2}-[a-z].*$/gim;
const STORY_MARKER_PATTERN = /<!-- prd-story: (?<key>\S+) -->/;
const REQUIRED_SECTION_LIST = ['Problem', 'Goals', 'Non-goals', 'Architecture impact'];
const REQUIRED_ITEM_KIND_MAP = {
  [ITEM_KIND.BEHAVIOUR]: 'Behaviour',
  [ITEM_KIND.ACCEPTANCE]: 'Acceptance criteria',
};

const splitTitle = (text) => {
  const [firstLine, ...lineList] = text.trimStart().split('\n');
  const title = TITLE_PATTERN.exec(firstLine)?.groups.title.trim() ?? null;

  return { title, body: title === null ? text : lineList.join('\n').trim() };
};

const parseDependencyList = (body) =>
  [...body.matchAll(DEPENDENCY_LINE_PATTERN)].flatMap(({ groups }) =>
    groups.ids.split(',').map((id) => id.trim()),
  );

const listUnreadDependencyLineList = (body) =>
  (body.replace(DEPENDENCY_LINE_PATTERN, '').match(DEPENDENCY_LIKE_LINE_PATTERN) ?? []).map(
    (line) => line.trim(),
  );

const parseStory = ({ id, text }) => {
  const { title, body } = splitTitle(text);

  return { id, title, body, dependencyList: parseDependencyList(body) };
};

/*
 * `fileList` holds `{ path, text }` with paths relative to the folder of the PRD. The story files
 * are in the order of their numbers, which is also the order the issues are created in.
 */
export const parsePrd = ({ name, fileList }) => {
  const prdFile = fileList.find(({ path }) => path === PRD_FILE_NAME) ?? null;
  const storyList = fileList
    .flatMap(({ path, text }) => {
      const id = STORY_PATH_PATTERN.exec(path)?.groups.id;

      return id === undefined ? [] : [parseStory({ id, text })];
    })
    .toSorted((left, right) => left.id.localeCompare(right.id));

  return {
    name,
    prdText: prdFile?.text ?? null,
    storyList,
    unknownPathList: fileList
      .map(({ path }) => path)
      .filter((path) => path !== PRD_FILE_NAME && !STORY_PATH_PATTERN.test(path)),
  };
};

const listPrdTextProblems = (prdText) => {
  if (prdText === null) {
    return [`${PRD_FILE_NAME}: is missing`];
  }

  const sectionNameSet = new Set(
    [...prdText.matchAll(SECTION_PATTERN)].map(({ groups }) => groups.name),
  );

  return [
    ...(splitTitle(prdText).title === null
      ? [`${PRD_FILE_NAME}: must start with a "# " title`]
      : []),
    ...REQUIRED_SECTION_LIST.filter((name) => !sectionNameSet.has(name)).map(
      (name) => `${PRD_FILE_NAME}: needs the section "## ${name}"`,
    ),
  ];
};

const listStoryProblems = (story, earlierIdList) => {
  const kindSet = new Set(parseStoryItemList(story.body).map(({ id }) => getItemKind(id)));

  return [
    ...(story.title === null ? ['must start with a "# " title'] : []),
    ...Object.entries(REQUIRED_ITEM_KIND_MAP)
      .filter(([kind]) => !kindSet.has(kind))
      .map(([, section]) => `needs a list under "## ${section}"`),
    ...story.dependencyList
      .filter((id) => !earlierIdList.includes(id))
      .map((id) => `depends on "${id}", which is not an earlier story of this PRD`),
    ...listUnreadDependencyLineList(story.body).map(
      (line) => `"${line}" is not read as a dependency; write "Depends on: <NN>-<slug>"`,
    ),
    ...(parseBlockerNumberList(story.body).length === EMPTY_LENGTH
      ? []
      : ['must name its blockers with "Depends on:", not with "Blocked by"']),
  ].map((problem) => `stories/${story.id}.md: ${problem}`);
};

const listNumberProblems = (storyList) => {
  const numberList = storyList.map(({ id }) => id.split('-').at(FIRST_INDEX));
  const repeatedNumberSet = new Set(
    numberList.filter((number, index) => numberList.indexOf(number) !== index),
  );

  return [...repeatedNumberSet].map((number) => `stories: the number ${number} is used twice`);
};

export const listPrdProblems = ({ name, prdText, storyList, unknownPathList }) =>
  [
    ...(PRD_NAME_PATTERN.test(name) ? [] : ['the folder must be named <NNN>-<slug>']),
    ...unknownPathList.map((path) => `${path}: is neither ${PRD_FILE_NAME} nor a story file`),
    ...listPrdTextProblems(prdText),
    ...(storyList.length === EMPTY_LENGTH ? ['stories: needs at least one story file'] : []),
    ...listNumberProblems(storyList),
    ...storyList.flatMap((story, index) =>
      listStoryProblems(
        story,
        storyList.slice(FIRST_INDEX, index).map(({ id }) => id),
      ),
    ),
  ].map((problem) => `${name}: ${problem}`);

const createInvalidPrdError = (problemList) =>
  new AfkError({
    code: INVALID_PRD_CODE,
    message: problemList.join('; '),
    exitCode: EXIT_CODE.REFUSED,
    details: problemList,
  });

const listPullPrdPathList = async (gh, number) => {
  const changedFileList = await gh.listPullFiles(number);

  return changedFileList
    .filter(
      ({ filename, status }) => filename.startsWith(PRD_PATH_PREFIX) && status !== REMOVED_STATUS,
    )
    .map(({ filename }) => filename.slice(PRD_PATH_PREFIX.length));
};

const getSinglePrdName = (pathList, number) => {
  const nameList = [...new Set(pathList.map((path) => path.split('/').at(FIRST_INDEX)))];

  if (nameList.length !== SINGLE_PRD_COUNT) {
    throw createInvalidPrdError([
      `#${number} must hold the files of one PRD under ${PRDS_DIR}, and it holds ${nameList.length}`,
    ]);
  }

  return nameList.at(FIRST_INDEX);
};

// The files are read at the head SHA of the pull request: that is what the human approved.
export const readPullPrd = async ({ gh }, { number, headSha }) => {
  const pathList = await listPullPrdPathList(gh, number);
  const name = getSinglePrdName(pathList, number);
  const fileList = await Promise.all(
    pathList.map(async (path) => ({
      path: path.slice(name.length + '/'.length),
      text: await gh.getFileText({ path: `${PRD_PATH_PREFIX}${path}`, ref: headSha }),
    })),
  );
  const prd = parsePrd({ name, fileList });
  const problemList = listPrdProblems(prd);

  if (problemList.length > EMPTY_LENGTH) {
    throw createInvalidPrdError(problemList);
  }

  return prd;
};

const buildStoryKey = (prd, id) => `${prd.name}/${id}`;

const formatNumberList = (numberList) => numberList.map((number) => `#${number}`).join(', ');

const buildStoryBody = ({ prd, story, pullNumber, blockerNumberList }) =>
  [
    ...(blockerNumberList.length === EMPTY_LENGTH
      ? []
      : [`Blocked by ${formatNumberList(blockerNumberList)}`]),
    story.body.replace(DEPENDENCY_LINE_PATTERN, '').trim(),
    `From the PRD \`${PRDS_DIR}/${prd.name}/${PRD_FILE_NAME}\`, merged in #${pullNumber}. The PRD is background; this issue is the source of the requirements.`,
    `<!-- prd-story: ${buildStoryKey(prd, story.id)} -->`,
  ].join('\n\n');

const listStoryLabelKeyList = ({ story, config }) => {
  if (story.dependencyList.length > EMPTY_LENGTH) {
    return ['story', 'blocked'];
  }

  return config.prdStories.autoReady ? ['story', 'ready'] : ['story'];
};

// A tick can stop between two issues, so the next one looks for what is there already.
const readExistingStoryMap = async ({ gh, config }) => {
  const issueList = await gh.listIssues({ labelList: [config.labels.story], state: 'all' });

  return new Map(
    issueList
      .filter(({ user }) => checkIsTrustedLogin(user?.login, config.humans))
      .flatMap(({ number, body }) => {
        const key = STORY_MARKER_PATTERN.exec(body ?? '')?.groups.key;

        return key === undefined ? [] : [[key, number]];
      }),
  );
};

const createStoryIssue = async ({ gh, config }, { prd, story, pullNumber, numberByKey }) => {
  const blockerNumberList = story.dependencyList.map((id) =>
    numberByKey.get(buildStoryKey(prd, id)),
  );
  const { number } = await gh.createIssue({
    title: story.title,
    body: buildStoryBody({ prd, story, pullNumber, blockerNumberList }),
    labelList: listStoryLabelKeyList({ story, config }).map((labelKey) => config.labels[labelKey]),
  });

  return number;
};

export const createPrdStories = async (ctx, { prd, pullNumber }) => {
  const numberByKey = await readExistingStoryMap(ctx);
  const createdList = [];

  // One after another: a story names the numbers of the earlier ones.
  for (const story of prd.storyList) {
    const key = buildStoryKey(prd, story.id);

    if (!numberByKey.has(key)) {
      const number = await createStoryIssue(ctx, { prd, story, pullNumber, numberByKey });

      numberByKey.set(key, number);
      createdList.push(number);
    }
  }

  return {
    createdList,
    storyList: prd.storyList.map(({ id }) => ({
      id,
      number: numberByKey.get(buildStoryKey(prd, id)),
    })),
  };
};

const readPrdFolder = (rootDir, name) => {
  const dir = join(rootDir, PRDS_DIR, name);
  const pathList = readdirSync(dir, { recursive: true }).filter((path) =>
    statSync(join(dir, path)).isFile(),
  );

  return parsePrd({
    name,
    fileList: pathList.map((path) => ({ path, text: readFileSync(join(dir, path), 'utf8') })),
  });
};

export const checkPrdTree = (rootDir = REPO_ROOT) => {
  const prdsDir = join(rootDir, PRDS_DIR);
  const nameList = existsSync(prdsDir) ? readdirSync(prdsDir).toSorted() : [];
  const problemList = nameList.flatMap((name) =>
    statSync(join(prdsDir, name)).isDirectory()
      ? listPrdProblems(readPrdFolder(rootDir, name))
      : [`${name}: is not a folder of a PRD`],
  );

  return { ok: problemList.length === EMPTY_LENGTH, prdCount: nameList.length, problemList };
};

const createStoriesOfPull = async (ctx, number) => {
  const pull = await ctx.gh.getPull(number);

  if (typeof pull.merged_at !== 'string') {
    throw createInvalidPrdError([`#${number} is not merged`]);
  }

  const prd = await readPullPrd(ctx, { number, headSha: pull.head.sha });

  return { ok: true, pr: number, ...(await createPrdStories(ctx, { prd, pullNumber: number })) };
};

const USAGE = 'usage: prds.mjs check | create-stories <merged-pr> [--dry-run]';

export const main = async (argList, createCtx = createContext, rootDir = REPO_ROOT) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: { 'dry-run': { type: 'boolean', default: false } },
  });
  const [command, target] = positionals;

  if (command === 'check') {
    const output = checkPrdTree(rootDir);

    return { output, exitCode: output.ok ? EXIT_CODE.OK : EXIT_CODE.FAILURE };
  }

  if (command === 'create-stories' && target !== undefined) {
    const ctx = createCtx({ dryRun: values['dry-run'] });
    const result = await createStoriesOfPull(ctx, parseItemNumber(target, 'merged-pr'));

    return { output: withDryRunReport(ctx, result) };
  }

  throw createUsageError(USAGE);
};

if (import.meta.main) {
  await runCli(main);
}

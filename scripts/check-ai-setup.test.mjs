import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { env, execPath } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT_PATH = fileURLToPath(new URL('check-ai-setup.mjs', import.meta.url));
const BUDGET_PATH = 'scripts/ai-setup-budget.json';
const LOCK_PATH = 'skills-lock.json';
const ALPHA_SKILL_PATH = '.claude/skills/alpha/SKILL.md';
const COMMAND_PATH = '.claude/commands/fix.md';
const AGENT_PATH = '.claude/agents/worker.md';
const NESTED_PATH = 'packages/demo/AGENTS.md';
const ROOMY_BUDGET = 100_000;

// Inside a git hook these variables point git at the real repository instead of the fixture.
const CHILD_ENV = Object.fromEntries(
  Object.entries(env).filter(([name]) => !name.startsWith('GIT_')),
);

const convertToJson = (value) => `${JSON.stringify(value)}\n`;

const joinLineList = (lineList) => `${lineList.join('\n')}\n`;

const prepareMarkdown = ({ frontmatterLineList, body = 'Body.' }) =>
  joinLineList(['---', ...frontmatterLineList, '---', '', body]);

const prepareSkill = (name, description = `Skill ${name}.`) =>
  prepareMarkdown({ frontmatterLineList: [`name: ${name}`, `description: ${description}`] });

const prepareLock = (nameList) =>
  convertToJson({
    version: 1,
    skills: Object.fromEntries(nameList.map((name) => [name, { sourceType: 'local' }])),
  });

const prepareFileMap = () => ({
  '.gitignore': 'dist/\n',
  'AGENTS.md': joinLineList([
    '# Root',
    '',
    'See [the guide](docs/ai/knowledge/guide.md), `packages/demo/src/index.ts` and',
    '@docs/ai/knowledge/guide.md for more.',
  ]),
  'CLAUDE.md': '@AGENTS.md\n\nClaude only.\n',
  [NESTED_PATH]: joinLineList([
    '# Demo',
    '',
    'Code is in `src/index.ts`; see [the guide](../../docs/ai/knowledge/guide.md).',
  ]),
  'packages/demo/CLAUDE.md': '\n@AGENTS.md\n\n',
  'packages/demo/src/index.ts': '',
  'packages/demo/src/[locale]/page.tsx': '',
  'packages/demo/contour/rule.mjs': '',
  '.claude/rules/style.md': 'Rule for `packages/demo/`.\n',
  'docs/ai/knowledge/guide.md': '# Guide\n\n## Section\n',
  [AGENT_PATH]: prepareMarkdown({
    frontmatterLineList: ['name: worker', 'description: Works.'],
  }),
  [COMMAND_PATH]: prepareMarkdown({ frontmatterLineList: ['description: Fixes.'] }),
  [ALPHA_SKILL_PATH]: prepareSkill('alpha'),
  '.claude/skills/beta/SKILL.md': prepareSkill('beta'),
  [LOCK_PATH]: prepareLock(['alpha', 'beta']),
  [BUDGET_PATH]: convertToJson({ maxBytes: ROOMY_BUDGET, comment: 'Only down.' }),
});

const omitFile = (path) =>
  Object.fromEntries(Object.entries(prepareFileMap()).filter(([filePath]) => filePath !== path));

const appendToFile = (path, text) => {
  const fileMap = prepareFileMap();

  return { ...fileMap, [path]: `${fileMap[path]}${text}\n` };
};

const getLastLineNumber = (source) => source.trimEnd().split('\n').length;

const prepareFileMapWithDescription = (descriptionLineList) => ({
  ...prepareFileMap(),
  [ALPHA_SKILL_PATH]: prepareMarkdown({
    frontmatterLineList: ['name: alpha', ...descriptionLineList, 'license: MIT'],
  }),
});

let fixtureRoot = '';

const writeFixture = (fileMap) => {
  for (const [path, content] of Object.entries(fileMap)) {
    const filePath = join(fixtureRoot, path);

    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }
};

const runGit = (argumentList) => {
  const { status } = spawnSync('git', argumentList, { cwd: fixtureRoot, env: CHILD_ENV });

  expect(status).toBe(0);
};

const runScript = () => {
  const { status, stdout, stderr } = spawnSync(execPath, [SCRIPT_PATH], {
    cwd: fixtureRoot,
    env: CHILD_ENV,
    encoding: 'utf8',
  });

  return {
    status,
    stdout,
    stderr,
    problemList: stderr
      .split('\n')
      .filter((line) => line.startsWith('  '))
      .map((line) => line.trim()),
  };
};

const runCheck = (fileMap) => {
  runGit(['init', '--quiet']);
  writeFixture(fileMap);

  return runScript();
};

const getTotal = (result) => {
  expect(result.status).toBe(0);

  return Number(/(?<total>\d+) of \d+ bytes/u.exec(result.stdout).groups.total);
};

const expectProblemList = (result, expectedProblemList) => {
  expect(result.problemList).toEqual(expectedProblemList);
  expect(result.status).toBe(1);
};

beforeEach(() => {
  fixtureRoot = mkdtempSync(join(tmpdir(), 'ai-setup-'));
});

afterEach(() => {
  rmSync(fixtureRoot, { recursive: true, force: true });
});

describe('correct repository', () => {
  it('passes and prints the total and the budget', () => {
    const actual = runCheck(prepareFileMap());

    expect(actual.stderr).toBe('');
    expect(actual.status).toBe(0);
    expect(actual.stdout).toMatch(/^AI setup OK: \d+ of 100000 bytes\n$/u);
  });
});

describe('size budget', () => {
  const FIVE_DESCRIPTION_FILE_MAP = {
    'AGENTS.md': 'a'.repeat(50),
    'CLAUDE.md': 'é'.repeat(20),
    [ALPHA_SKILL_PATH]: prepareSkill('alpha', 'b'.repeat(30)),
    '.claude/skills/beta/SKILL.md': prepareSkill('beta', 'c'.repeat(5)),
    [AGENT_PATH]: prepareMarkdown({ frontmatterLineList: [`description: ${'d'.repeat(20)}`] }),
    [COMMAND_PATH]: prepareMarkdown({ frontmatterLineList: [`description: ${'e'.repeat(10)}`] }),
  };
  const FIVE_DESCRIPTION_TOTAL = 155;

  it('fails over the budget and names the five largest parts, largest first', () => {
    const actual = runCheck({
      ...prepareFileMap(),
      ...FIVE_DESCRIPTION_FILE_MAP,
      [BUDGET_PATH]: convertToJson({ maxBytes: FIVE_DESCRIPTION_TOTAL - 1 }),
    });

    expectProblemList(actual, [
      `${BUDGET_PATH}: the AI setup has 155 bytes, the budget is 154; largest parts: AGENTS.md 50, CLAUDE.md 40, ${ALPHA_SKILL_PATH} 30, ${AGENT_PATH} 20, ${COMMAND_PATH} 10`,
    ]);
  });

  it('passes when the total equals the budget', () => {
    const actual = runCheck({
      ...prepareFileMap(),
      ...FIVE_DESCRIPTION_FILE_MAP,
      [BUDGET_PATH]: convertToJson({ maxBytes: FIVE_DESCRIPTION_TOTAL }),
    });

    expect(getTotal(actual)).toBe(FIVE_DESCRIPTION_TOTAL);
  });

  it.each([
    { kind: 'skill', path: ALPHA_SKILL_PATH },
    { kind: 'command', path: COMMAND_PATH },
    { kind: 'agent', path: AGENT_PATH },
  ])('counts the description of a $kind', ({ path }) => {
    const prepareWithDescription = (description) => ({
      ...prepareFileMap(),
      [path]: prepareMarkdown({
        frontmatterLineList: ['name: alpha', `description: ${description}`],
      }),
    });
    const shortTotal = getTotal(runCheck(prepareWithDescription('Short.')));

    writeFixture(prepareWithDescription('Short, and longer.'));

    expect(getTotal(runScript())).toBe(shortTotal + ', and longer'.length);
  });

  it.each([
    { form: 'plain', lineList: ['description: It is: "a" b'], value: 'It is: "a" b' },
    { form: 'single-quoted', lineList: ["description: 'It''s a b'"], value: "It's a b" },
    {
      form: 'double-quoted',
      lineList: [String.raw`description: "Say \"a\" b"`],
      value: 'Say "a" b',
    },
    {
      form: 'continued',
      lineList: ['description:', '  One two', '  three.'],
      value: 'One two three.',
    },
    {
      form: 'folded',
      lineList: ['description: >-', '  One two', '  three.'],
      value: 'One two three.',
    },
    {
      form: 'not model-invocable',
      lineList: ['description: Hidden.', 'disable-model-invocation: true'],
      value: 'Hidden.',
    },
  ])('counts the parsed value of a $form description', ({ lineList, value }) => {
    const oneByteTotal = getTotal(runCheck(prepareFileMapWithDescription(['description: x'])));

    writeFixture(prepareFileMapWithDescription(lineList));

    expect(getTotal(runScript())).toBe(oneByteTotal - 1 + value.length);
  });

  it('reports a missing budget file', () => {
    expectProblemList(runCheck(omitFile(BUDGET_PATH)), [`${BUDGET_PATH}: file is missing`]);
  });

  it('reports a malformed budget file', () => {
    const actual = runCheck({ ...prepareFileMap(), [BUDGET_PATH]: '{\n  "maxBytes": x\n}' });

    expectProblemList(actual, [expect.stringMatching(/^scripts\/ai-setup-budget\.json: .*JSON/u)]);
  });

  it.each(['{}', '{"maxBytes":"100"}', 'null'])(
    'reports the budget %s without a number',
    (source) => {
      const actual = runCheck({ ...prepareFileMap(), [BUDGET_PATH]: source });

      expectProblemList(actual, [`${BUDGET_PATH}: "maxBytes" must be a number`]);
    },
  );
});

describe('dead references', () => {
  it.each([
    { form: 'import', text: 'See @docs/gone.md.', path: 'docs/gone.md' },
    { form: 'link', text: '[a](../gone.md)', path: '../gone.md' },
    { form: 'link that leaves the repository', text: '[a](../../../x.md)', path: '../../../x.md' },
    { form: 'link next to a live one', text: '[a](AGENTS.md) [b](gone.md "t")', path: 'gone.md' },
    { form: 'path from the root', text: '`packages/demo/gone`', path: 'packages/demo/gone' },
    { form: 'path from the package', text: '`src/gone`', path: 'src/gone' },
    { form: 'package file', text: '`contour/gone.mjs`', path: 'contour/gone.mjs' },
    { form: 'package directory', text: '`contour/gone/`', path: 'contour/gone/' },
    { form: 'path with other case', text: '`src/Index.ts`', path: 'src/Index.ts' },
    { form: 'path with a line', text: '`src/gone.ts:12`', path: 'src/gone.ts:12' },
    { form: 'path to a parent', text: '`../gone/a.md`', path: '../gone/a.md' },
    { form: 'path to a parent without an extension', text: '`../gone`', path: '../gone' },
    { form: 'path from the file', text: '`./gone.ts`', path: './gone.ts' },
    { form: 'path in a directory that is gone', text: '`gone/a.mjs`', path: 'gone/a.mjs' },
    { form: 'directory that is gone', text: '`gone/`', path: 'gone/' },
    { form: 'link in angle brackets', text: '[a](<gone.md>)', path: 'gone.md' },
    { form: 'reference-style link', text: '[a]: gone.md', path: 'gone.md' },
    {
      form: 'reference-style link with a title',
      text: '[a]: <../gone.md> "t"',
      path: '../gone.md',
    },
  ])('reports a dead $form with file, line and path', ({ text, path }) => {
    const fileMap = appendToFile(NESTED_PATH, text);
    const line = getLastLineNumber(fileMap[NESTED_PATH]);

    expectProblemList(runCheck(fileMap), [`${NESTED_PATH}:${line}: dead reference ${path}`]);
  });

  it.each([
    'AGENTS.md',
    'CLAUDE.md',
    NESTED_PATH,
    '.claude/rules/style.md',
    ALPHA_SKILL_PATH,
    AGENT_PATH,
    'docs/ai/knowledge/guide.md',
  ])('reads %s', (path) => {
    const fileMap = appendToFile(path, 'See `docs/gone.md`.');
    const line = getLastLineNumber(fileMap[path]);

    expectProblemList(runCheck(fileMap), [`${path}:${line}: dead reference docs/gone.md`]);
  });

  it.each([
    '`packages/<name>/src`',
    '`packages/*/AGENTS.md`',
    '`packages/{en,uk}/home.json`',
    '`docs/…`',
    '`docs/...`',
    '`docs/$NAME.md`',
    '`node packages/missing.mjs`',
    '`scripts/missing.mjs --flag`',
    '`@supertool/features`',
    'The package @supertool/features',
    '`@supertool/core/src/app-error/`',
    '`https://example.com/a.md`',
    '[a](https://example.com/a.md)',
    '[a](mailto:a@example.com)',
    '[a](#section)',
    '[a](docs/<name>.md)',
    '`[a](gone.md)` and `@gone.md`',
    '`TOOLS-1/some-branch`',
    '`ui/ExportMenu`',
    '`./types.gen`',
    '`gone/ExportMenu`',
    '`Path=/`',
    '[a]: https://example.com/a.md',
    '[a]: #section',
    '[^1]: gone.md is a footnote',
    '[a]: is prose',
    '`/etc/gone.conf`',
    '`contour/config-severity`',
    '```\n`docs/gone.md` [a](gone.md)\n@gone.md\n```',
    '~~~~md\n~~~\n`docs/gone.md`\n~~~~',
  ])('does not take %s for a path', (text) => {
    const actual = runCheck(appendToFile(NESTED_PATH, text));

    expect(actual.problemList).toEqual([]);
    expect(actual.status).toBe(0);
  });

  it('checks the text after a fenced block', () => {
    const fileMap = appendToFile(NESTED_PATH, '```\ncode\n```\n`docs/gone.md`');
    const line = getLastLineNumber(fileMap[NESTED_PATH]);

    expectProblemList(runCheck(fileMap), [`${NESTED_PATH}:${line}: dead reference docs/gone.md`]);
  });

  it.each([
    '`src/[locale]/page.tsx`',
    '[a](src/[locale]/page.tsx)',
    '`src/index.ts:12`',
    '`src/[locale]/`',
    '`packages/demo/src/`',
    '[a](../../docs/ai/knowledge/guide.md#section)',
    '[a](../..)',
    '`../../docs/ai/knowledge/guide.md`',
    '`../demo/src`',
    '`./src/index.ts:12`',
    '`knowledge/guide.md`',
    '`knowledge/`',
    '[a](<src/index.ts>)',
    '[a]: ../../docs/ai/knowledge/guide.md#section "Guide"',
  ])('accepts the live path %s', (text) => {
    const actual = runCheck(appendToFile(NESTED_PATH, text));

    expect(actual.problemList).toEqual([]);
    expect(actual.status).toBe(0);
  });

  it('accepts a path that is alive only from the package although the root has its first segment', () => {
    const actual = runCheck({
      ...appendToFile(NESTED_PATH, '`src/index.ts`'),
      'src/other.ts': '',
    });

    expect(actual.problemList).toEqual([]);
  });

  it('reports the paths of a package directory that is renamed', () => {
    const { 'packages/demo/contour/rule.mjs': rule, ...fileMap } = appendToFile(
      NESTED_PATH,
      '`contour/rule.mjs`',
    );
    const line = getLastLineNumber(fileMap[NESTED_PATH]);

    expectProblemList(runCheck({ ...fileMap, 'packages/demo/checks/rule.mjs': rule }), [
      `${NESTED_PATH}:${line}: dead reference contour/rule.mjs`,
    ]);
  });

  it('reports a path that exists on disk but is git-ignored', () => {
    const actual = runCheck({
      ...appendToFile('AGENTS.md', '`packages/demo/dist/index.js`'),
      'packages/demo/dist/index.js': '',
    });

    expectProblemList(actual, ['AGENTS.md:5: dead reference packages/demo/dist/index.js']);
  });

  it('reports a tracked path that is deleted on disk', () => {
    runGit(['init', '--quiet']);
    writeFixture({ ...appendToFile('AGENTS.md', '`docs/old.md`'), 'docs/old.md': '' });
    runGit(['add', '--all']);
    rmSync(join(fixtureRoot, 'docs/old.md'));

    expectProblemList(runScript(), ['AGENTS.md:5: dead reference docs/old.md']);
  });

  it('accepts a path on the exception list and nothing below it', () => {
    const actual = runCheck({
      ...appendToFile('AGENTS.md', '`docs/product/prds/` `docs/product/prds/gone.md`'),
      'docs/product/roadmap.md': '',
    });

    expectProblemList(actual, ['AGENTS.md:5: dead reference docs/product/prds/gone.md']);
  });
});

describe('pairs', () => {
  it('reports a nested AGENTS.md without CLAUDE.md', () => {
    expectProblemList(runCheck(omitFile('packages/demo/CLAUDE.md')), [
      `${NESTED_PATH}: packages/demo/CLAUDE.md is missing`,
    ]);
  });

  it('reports a nested CLAUDE.md with other content', () => {
    expectProblemList(runCheck(appendToFile('packages/demo/CLAUDE.md', 'More.')), [
      'packages/demo/CLAUDE.md: the only content must be @AGENTS.md',
    ]);
  });
});

describe('frontmatter', () => {
  it.each([
    { state: 'no name', lineList: ['description: Text.'], keyList: ['name'] },
    { state: 'no description', lineList: ['name: alpha'], keyList: ['description'] },
    { state: 'an empty name', lineList: ['name:', 'description: Text.'], keyList: ['name'] },
    {
      state: 'an empty description',
      lineList: ['name: alpha', "description: ''"],
      keyList: ['description'],
    },
    {
      state: 'only a nested name',
      lineList: ['metadata:', '  name: alpha', 'description: Text.'],
      keyList: ['name'],
    },
  ])('reports a skill with $state', ({ lineList, keyList }) => {
    const actual = runCheck({
      ...prepareFileMap(),
      [ALPHA_SKILL_PATH]: prepareMarkdown({ frontmatterLineList: lineList }),
    });

    expectProblemList(
      actual,
      keyList.map((key) => `${ALPHA_SKILL_PATH}: frontmatter has no ${key}`),
    );
  });

  it('reports a skill without frontmatter', () => {
    const actual = runCheck({
      ...prepareFileMap(),
      [ALPHA_SKILL_PATH]: 'name: alpha\ndescription: Text.\n',
    });

    expectProblemList(actual, [
      `${ALPHA_SKILL_PATH}: frontmatter has no name`,
      `${ALPHA_SKILL_PATH}: frontmatter has no description`,
    ]);
  });

  it('reports a skill directory without SKILL.md', () => {
    const actual = runCheck({
      ...omitFile(ALPHA_SKILL_PATH),
      '.claude/skills/alpha/notes.md': '',
    });

    expectProblemList(actual, ['.claude/skills/alpha: SKILL.md is missing']);
  });
});

describe('skills lock', () => {
  it('reports a skill directory without an entry', () => {
    expectProblemList(runCheck({ ...prepareFileMap(), [LOCK_PATH]: prepareLock(['alpha']) }), [
      `${LOCK_PATH}: no entry for the skill beta`,
    ]);
  });

  it('reports an entry without a directory', () => {
    const actual = runCheck({
      ...prepareFileMap(),
      [LOCK_PATH]: prepareLock(['alpha', 'beta', 'gamma']),
    });

    expectProblemList(actual, [`${LOCK_PATH}: the entry gamma has no skill directory`]);
  });

  it('reports a missing lock', () => {
    expectProblemList(runCheck(omitFile(LOCK_PATH)), [`${LOCK_PATH}: file is missing`]);
  });

  it.each(['{}', 'null', '{"skills":[]}'])('reports the lock %s without skills', (source) => {
    expectProblemList(runCheck({ ...prepareFileMap(), [LOCK_PATH]: source }), [
      `${LOCK_PATH}: "skills" must be an object`,
    ]);
  });

  it('reports a malformed lock', () => {
    expectProblemList(runCheck({ ...prepareFileMap(), [LOCK_PATH]: '{' }), [
      expect.stringMatching(/^skills-lock\.json: .*JSON/u),
    ]);
  });
});

describe('several problems', () => {
  it('reports every problem of every check in one run', () => {
    const actual = runCheck({
      ...appendToFile('AGENTS.md', '`docs/gone.md`\n`docs/lost.md`'),
      'packages/demo/CLAUDE.md': 'Other.\n',
      [ALPHA_SKILL_PATH]: prepareMarkdown({ frontmatterLineList: ['name: alpha'] }),
      [LOCK_PATH]: prepareLock(['alpha', 'gamma']),
      [BUDGET_PATH]: convertToJson({ maxBytes: 1 }),
    });

    expectProblemList(actual, [
      expect.stringContaining('the budget is 1;'),
      'AGENTS.md:5: dead reference docs/gone.md',
      'AGENTS.md:6: dead reference docs/lost.md',
      'packages/demo/CLAUDE.md: the only content must be @AGENTS.md',
      `${ALPHA_SKILL_PATH}: frontmatter has no description`,
      `${LOCK_PATH}: no entry for the skill beta`,
      `${LOCK_PATH}: the entry gamma has no skill directory`,
    ]);
  });

  it('runs the other checks when an input file is broken', () => {
    const actual = runCheck({
      ...appendToFile('AGENTS.md', '`docs/gone.md`'),
      [LOCK_PATH]: '[',
      [BUDGET_PATH]: '[',
    });

    expect(actual.problemList).toHaveLength(3);
    expect(actual.status).toBe(1);
  });
});

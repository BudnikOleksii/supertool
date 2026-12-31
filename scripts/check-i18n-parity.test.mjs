import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseConstantValueList } from './ops/constant-list.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('check-i18n-parity.mjs', import.meta.url));
const MESSAGES_DIR = join('apps', 'demo', 'messages');
const MULTILINE_MALFORMED_SOURCE = '{\n  "a": x\n}';

const THEME_CONSTANT_PATH = 'packages/widgets/src/app-frame/model/theme-option.ts';
const LOCALE_CONSTANT_PATH = 'packages/shared/config/src/i18n/locales.ts';
const SCRIPT_FILE_LIST = ['check-i18n-parity.mjs', 'ops/constant-list.mjs'];

const readConstantSource = (constantPath) =>
  readFileSync(new URL(`../${constantPath}`, import.meta.url), 'utf8');

const readConstantValueList = (constantName, constantPath) =>
  parseConstantValueList({
    source: readConstantSource(constantPath),
    constantName,
  });

const THEME_OPTION_LIST = readConstantValueList('THEME_OPTION_LIST', THEME_CONSTANT_PATH);
const LOCALE_CODE_LIST = readConstantValueList('LOCALE_CODE_LIST', LOCALE_CONSTANT_PATH);

const SWITCHER_CASE_LIST = [
  ...THEME_OPTION_LIST.map((value) => ({
    constantName: 'THEME_OPTION_LIST',
    switcher: 'themeSwitcher',
    value,
  })),
  ...LOCALE_CODE_LIST.map((value) => ({
    constantName: 'LOCALE_CODE_LIST',
    switcher: 'localeSwitcher',
    value,
  })),
];

const prepareLabelMap = (valueList) =>
  Object.fromEntries(['label', ...valueList].map((value) => [value, `Label of ${value}`]));

const prepareAppFrame = () => ({
  themeSwitcher: prepareLabelMap(THEME_OPTION_LIST),
  localeSwitcher: prepareLabelMap(LOCALE_CODE_LIST),
});

const prepareAppFrameWithout = ({ switcher, value }) => {
  const appFrame = prepareAppFrame();

  delete appFrame[switcher][value];

  return appFrame;
};

const prepareFileMap = () => ({
  'en/app-frame.json': prepareAppFrame(),
  'en/home-page.json': { title: 'Home', subtitle: 'Welcome' },
  'en/sign-in-page.json': { title: 'Sign in', submit: 'Go' },
  'uk/app-frame.json': prepareAppFrame(),
  'uk/home-page.json': { title: 'Home', subtitle: 'Welcome' },
  'uk/sign-in-page.json': { title: 'Sign in', submit: 'Go' },
});

const omitFileList = (fileMap, omittedFileNameList) =>
  Object.fromEntries(
    Object.entries(fileMap).filter(([fileName]) => !omittedFileNameList.includes(fileName)),
  );

const prepareFileMapWithoutLocale = (locale) =>
  Object.fromEntries(
    Object.entries(prepareFileMap()).filter(([fileName]) => !fileName.startsWith(`${locale}/`)),
  );

const convertToSource = (content) =>
  typeof content === 'string' ? content : JSON.stringify(content);

let fixtureRoot = '';

const prepareFixturePath = (relativePath) => {
  const filePath = join(fixtureRoot, relativePath);

  mkdirSync(dirname(filePath), { recursive: true });

  return filePath;
};

const runParity = (fileMap, scriptPath = SCRIPT_PATH) => {
  for (const [fileName, content] of Object.entries(fileMap)) {
    writeFileSync(prepareFixturePath(join(MESSAGES_DIR, fileName)), convertToSource(content));
  }

  const { status, stdout, stderr } = spawnSync(execPath, [scriptPath], {
    cwd: fixtureRoot,
    encoding: 'utf8',
  });

  return {
    status,
    stdout,
    stderr,
    problemList: stderr
      .split('\n')
      .filter((line) => line.startsWith(`  ${MESSAGES_DIR}`))
      .map((line) => line.trim()),
  };
};

// The script finds the constants from its own location, so a copy inside the fixture reads the fixture's constants.
const runCopiedParity = (constantSourceMap, fileMap = prepareFileMap()) => {
  for (const fileName of SCRIPT_FILE_LIST) {
    copyFileSync(new URL(fileName, import.meta.url), prepareFixturePath(join('scripts', fileName)));
  }

  for (const [constantPath, source] of Object.entries(constantSourceMap)) {
    writeFileSync(prepareFixturePath(constantPath), source);
  }

  return runParity(fileMap, join(fixtureRoot, 'scripts', 'check-i18n-parity.mjs'));
};

const prepareConstantSourceMap = () => ({
  [THEME_CONSTANT_PATH]: readConstantSource(THEME_CONSTANT_PATH),
  [LOCALE_CONSTANT_PATH]: readConstantSource(LOCALE_CONSTANT_PATH),
});

const prepareConstantSourceMapWithFrench = () => {
  const source = readConstantSource(LOCALE_CONSTANT_PATH);
  const extendedSource = source.replace('} as const;', "  Fr: 'fr',\n} as const;");

  expect(
    parseConstantValueList({ source: extendedSource, constantName: 'LOCALE_CODE_LIST' }),
  ).toEqual([...LOCALE_CODE_LIST, 'fr']);

  return { ...prepareConstantSourceMap(), [LOCALE_CONSTANT_PATH]: extendedSource };
};

const getReportedLineList = ({ stderr }) =>
  stderr
    .split('\n')
    .filter((line) => line.startsWith('  '))
    .map((line) => line.trim());

const getProblemListOf = ({ problemList }, text) =>
  problemList.filter((problem) => problem.includes(text));

beforeEach(() => {
  fixtureRoot = mkdtempSync(join(tmpdir(), 'i18n-parity-'));
});

afterEach(() => {
  rmSync(fixtureRoot, { recursive: true, force: true });
});

describe('key parity', () => {
  it('passes when every locale has the same keys', () => {
    const actual = runParity(prepareFileMap());

    expect(actual.status).toBe(0);
    expect(actual.stdout).toContain('i18n key parity OK');
  });

  it('reports a key missing from one locale with its file', () => {
    const actual = runParity({ ...prepareFileMap(), 'uk/home-page.json': { title: 'Home' } });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(1);
    expect(actual.problemList[0]).toContain(join('uk', 'home-page.json'));
    expect(actual.problemList[0]).toContain('missing key "subtitle"');
  });
});

describe('unreadable content', () => {
  it('reports a malformed file on one line and still checks the other files', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'uk/home-page.json': MULTILINE_MALFORMED_SOURCE,
      'uk/sign-in-page.json': { title: 'Sign in' },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(2);
    expect(getProblemListOf(actual, join('uk', 'home-page.json'))).toEqual([
      expect.stringMatching(/Unexpected token.*"a": x \}.*is not valid JSON/u),
    ]);
    expect(getProblemListOf(actual, join('uk', 'sign-in-page.json'))).toEqual([
      expect.stringContaining('missing key "submit"'),
    ]);
    expect(actual.stderr).not.toMatch(/^\s+at /mu);
  });

  it('reports a malformed reference file once, without key lines', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': MULTILINE_MALFORMED_SOURCE,
      'fr/app-frame.json': prepareAppFrame(),
      'fr/home-page.json': { title: 'Accueil' },
      'fr/sign-in-page.json': { title: 'Connexion', submit: 'Go' },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: .*is not valid JSON/u),
    ]);
  });

  it('reports a file whose top level is an array and still checks the other files', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'uk/home-page.json': ['title'],
      'uk/sign-in-page.json': { title: 'Sign in' },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(2);
    expect(getProblemListOf(actual, join('uk', 'home-page.json'))).toEqual([
      expect.stringContaining('top-level JSON object'),
    ]);
    expect(getProblemListOf(actual, 'missing key "submit"')).toHaveLength(1);
  });

  it('reports a malformed file absent from the reference locale as extra and as malformed', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'uk/extra-page.json': MULTILINE_MALFORMED_SOURCE,
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(2);
    expect(getProblemListOf(actual, 'extra file extra-page.json')).toHaveLength(1);
    expect(getProblemListOf(actual, 'is not valid JSON')).toHaveLength(1);
  });
});

describe('empty namespace files', () => {
  it.each(['uk', 'en'])('reports a file that is empty only in %s, without key lines', (locale) => {
    const actual = runParity({ ...prepareFileMap(), [`${locale}/home-page.json`]: {} });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(1);
    expect(actual.problemList[0]).toContain(join(MESSAGES_DIR, locale, 'home-page.json'));
    expect(actual.problemList[0]).toContain('empty');
  });

  it('reports every empty file when only a third locale has keys', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': {},
      'uk/home-page.json': {},
      'fr/app-frame.json': prepareAppFrame(),
      'fr/home-page.json': { title: 'Accueil' },
      'fr/sign-in-page.json': { title: 'Connexion', submit: 'Go' },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: .*empty/u),
      expect.stringMatching(/uk\/home-page\.json: .*empty/u),
    ]);
  });

  it('passes when the file is empty in every locale', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': {},
      'uk/home-page.json': {},
    });

    expect(actual.status).toBe(0);
  });
});

describe('empty namespace file next to an absent one', () => {
  it('reports the missing file and the empty reference file', () => {
    const actual = runParity({
      ...omitFileList(prepareFileMap(), ['uk/home-page.json']),
      'en/home-page.json': {},
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      `${join(MESSAGES_DIR, 'uk')}: file home-page.json is missing (present in en/)`,
      `${join(MESSAGES_DIR, 'en', 'home-page.json')}: file is empty (another locale has no such file)`,
    ]);
  });

  it('reports the extra file and that it is empty', () => {
    const actual = runParity({
      ...omitFileList(prepareFileMap(), ['en/home-page.json']),
      'uk/home-page.json': {},
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      `${join(MESSAGES_DIR, 'uk')}: extra file home-page.json (absent from en/)`,
      `${join(MESSAGES_DIR, 'uk', 'home-page.json')}: file is empty (another locale has no such file)`,
    ]);
  });

  it('reports only the malformed file next to an empty one', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': {},
      'uk/home-page.json': MULTILINE_MALFORMED_SOURCE,
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/uk\/home-page\.json: .*is not valid JSON/u),
    ]);
  });
});

describe('absent reference directory', () => {
  const MISSING_REFERENCE_PROBLEM = `${MESSAGES_DIR}: reference locale file en.json is missing`;

  it('reports only the missing reference when the other locale is complete', () => {
    const actual = runParity(prepareFileMapWithoutLocale('en'));

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([MISSING_REFERENCE_PROBLEM]);
  });

  it('reports only the missing reference when its directory is a plain file', () => {
    const actual = runParity({ ...prepareFileMapWithoutLocale('en'), en: '' });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([MISSING_REFERENCE_PROBLEM]);
  });

  it('reports an empty file of another locale', () => {
    const actual = runParity({ ...prepareFileMapWithoutLocale('en'), 'uk/home-page.json': {} });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      MISSING_REFERENCE_PROBLEM,
      `${join(MESSAGES_DIR, 'uk', 'home-page.json')}: file is empty (another locale has no such file)`,
    ]);
  });

  it('reports an empty section of another locale', () => {
    const actual = runParity({
      ...prepareFileMapWithoutLocale('en'),
      'uk/home-page.json': { title: 'Home', section: {} },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      MISSING_REFERENCE_PROBLEM,
      expect.stringMatching(/uk\/home-page\.json: section "section" is empty/u),
    ]);
  });
});

describe('empty sections', () => {
  const HOME_PAGE = { title: 'Home', subtitle: 'Welcome' };

  it.each(['en', 'uk'])('reports a section that is empty in %s and absent elsewhere', (locale) => {
    const actual = runParity({
      ...prepareFileMap(),
      [`${locale}/home-page.json`]: { ...HOME_PAGE, section: {} },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      `${join(MESSAGES_DIR, locale, 'home-page.json')}: section "section" is empty (another locale does not have the same empty section)`,
    ]);
  });

  it('reports a nested empty section with its full key path', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { outer: { title: 'Outer', inner: {} } },
      'uk/home-page.json': { outer: { title: 'Outer' } },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: section "outer\.inner" is empty/u),
    ]);
  });

  it('reports the empty section next to the extra key of the other locale', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { ...HOME_PAGE, section: {} },
      'uk/home-page.json': { ...HOME_PAGE, section: { title: 'Section' } },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: section "section" is empty/u),
      expect.stringMatching(/uk\/home-page\.json: extra key "section\.title"/u),
    ]);
  });

  it('reports the missing file and the only, empty section of the present one', () => {
    const actual = runParity({
      ...omitFileList(prepareFileMap(), ['uk/home-page.json']),
      'en/home-page.json': { section: {} },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringContaining('file home-page.json is missing'),
      expect.stringMatching(/en\/home-page\.json: section "section" is empty/u),
    ]);
  });

  it('reports every empty section when only a third locale has keys in it', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { ...HOME_PAGE, section: {} },
      'uk/home-page.json': { ...HOME_PAGE, section: {} },
      'fr/app-frame.json': prepareAppFrame(),
      'fr/home-page.json': { ...HOME_PAGE, section: { title: 'Section' } },
      'fr/sign-in-page.json': { title: 'Connexion', submit: 'Go' },
    });

    expect(actual.status).toBe(1);
    expect(getProblemListOf(actual, 'section "section" is empty')).toEqual([
      expect.stringContaining(join('en', 'home-page.json')),
      expect.stringContaining(join('uk', 'home-page.json')),
    ]);
  });

  it('passes when the section is empty in every locale', () => {
    const homePage = { ...HOME_PAGE, section: {} };
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': homePage,
      'uk/home-page.json': homePage,
    });

    expect(actual.status).toBe(0);
  });
});

describe('arrays', () => {
  const HOME_PAGE = { title: 'Home', subtitle: 'Welcome' };

  it.each(['en', 'uk'])('reports an array that is empty in %s and absent elsewhere', (locale) => {
    const actual = runParity({
      ...prepareFileMap(),
      [`${locale}/home-page.json`]: { ...HOME_PAGE, steps: [] },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      `${join(MESSAGES_DIR, locale, 'home-page.json')}: array "steps" is empty (another locale does not have the same empty array)`,
    ]);
  });

  it('reports the empty array next to the extra key of the other locale', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { ...HOME_PAGE, steps: [] },
      'uk/home-page.json': { ...HOME_PAGE, steps: ['One'] },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: array "steps" is empty/u),
      expect.stringMatching(/uk\/home-page\.json: extra key "steps\.0"/u),
    ]);
  });

  it('reports a nested empty array with its full key path', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { outer: { title: 'Outer', steps: [] } },
      'uk/home-page.json': { outer: { title: 'Outer' } },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: array "outer\.steps" is empty/u),
    ]);
  });

  it('does not take an empty section for the same empty array', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { ...HOME_PAGE, steps: [] },
      'uk/home-page.json': { ...HOME_PAGE, steps: {} },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\/home-page\.json: array "steps" is empty/u),
      expect.stringMatching(/uk\/home-page\.json: section "steps" is empty/u),
    ]);
  });

  it.each([
    { state: 'empty', steps: [] },
    { state: 'filled', steps: ['One', 'Two'] },
  ])('passes when the same $state array is in every locale', ({ steps }) => {
    const homePage = { ...HOME_PAGE, steps };
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': homePage,
      'uk/home-page.json': homePage,
    });

    expect(actual.problemList).toEqual([]);
    expect(actual.status).toBe(0);
  });

  it('reports only the missing item of a shorter array', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'en/home-page.json': { ...HOME_PAGE, steps: ['One', 'Two'] },
      'uk/home-page.json': { ...HOME_PAGE, steps: ['One'] },
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/uk\/home-page\.json: missing key "steps\.1"/u),
    ]);
  });
});

describe('required locales', () => {
  it('requires the directory of a locale that is only in the constant', () => {
    const actual = runCopiedParity(prepareConstantSourceMapWithFrench());

    expect(actual.status).toBe(1);
    expect(actual.problemList).toContain(
      `${MESSAGES_DIR}: locale directory fr/ is missing entirely`,
    );
  });

  it('requires the flat file of a locale that is only in the constant', () => {
    const messages = { appFrame: prepareAppFrame() };
    const actual = runCopiedParity(prepareConstantSourceMapWithFrench(), {
      'en.json': messages,
      'uk.json': messages,
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toContain(
      `${MESSAGES_DIR}: locale file fr.json is missing entirely`,
    );
  });

  it('reports an absent directory of a locale in the constant', () => {
    const actual = runCopiedParity(prepareConstantSourceMap(), prepareFileMapWithoutLocale('uk'));

    expect(actual.status).toBe(1);
    expect(actual.problemList).toContain(
      `${MESSAGES_DIR}: locale directory uk/ is missing entirely`,
    );
  });

  it.each([
    {
      state: 'is missing',
      prepareSourceMap: () => omitFileList(prepareConstantSourceMap(), [LOCALE_CONSTANT_PATH]),
    },
    {
      state: 'cannot be parsed',
      prepareSourceMap: () => ({
        ...prepareConstantSourceMap(),
        [LOCALE_CONSTANT_PATH]: "export const LOCALE_CODE_LIST = ['en'];\n",
      }),
    },
  ])('still requires uk/ when the constant $state', ({ prepareSourceMap }) => {
    const actual = runCopiedParity(prepareSourceMap(), prepareFileMapWithoutLocale('uk'));

    expect(actual.status).toBe(1);
    expect(getReportedLineList(actual)).toEqual(
      expect.arrayContaining([
        expect.stringContaining(`${LOCALE_CONSTANT_PATH}: `),
        `${MESSAGES_DIR}: locale directory uk/ is missing entirely`,
      ]),
    );
  });
});

describe('switcher constants', () => {
  it.each(SWITCHER_CASE_LIST)(
    'reports $constantName value "$value" without a message key',
    ({ constantName, switcher, value }) => {
      const appFrame = prepareAppFrameWithout({ switcher, value });
      const actual = runParity({
        ...prepareFileMap(),
        'en/app-frame.json': appFrame,
        'uk/app-frame.json': appFrame,
      });

      expect(actual.status).toBe(1);
      expect(actual.problemList).toHaveLength(2);

      for (const [index, locale] of ['en', 'uk'].entries()) {
        const problem = actual.problemList[index];

        expect(problem).toContain(join(MESSAGES_DIR, locale, 'app-frame.json'));
        expect(problem).toContain(constantName);
        expect(problem).toContain(`"${value}"`);
        expect(problem).toContain(`"appFrame.${switcher}.${value}"`);
      }
    },
  );

  it('reports every expected key when no locale has the app-frame file', () => {
    const actual = runParity(
      omitFileList(prepareFileMap(), ['en/app-frame.json', 'uk/app-frame.json']),
    );

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(SWITCHER_CASE_LIST.length * 2);

    for (const { switcher, value } of SWITCHER_CASE_LIST) {
      expect(getProblemListOf(actual, `"appFrame.${switcher}.${value}"`)).toHaveLength(2);
    }
  });

  it('reports only the parse error for a malformed app-frame file', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'uk/app-frame.json': MULTILINE_MALFORMED_SOURCE,
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/uk\/app-frame\.json: .*is not valid JSON/u),
    ]);
  });
});

describe('unreadable switcher constants', () => {
  it('passes when the fixture has both constants in the supported shape', () => {
    expect(runCopiedParity(prepareConstantSourceMap()).status).toBe(0);
  });

  it.each([
    { constantName: 'THEME_OPTION_LIST', constantPath: THEME_CONSTANT_PATH },
    { constantName: 'LOCALE_CODE_LIST', constantPath: LOCALE_CONSTANT_PATH },
  ])('fails when $constantName has an unsupported shape', ({ constantName, constantPath }) => {
    const actual = runCopiedParity({
      ...prepareConstantSourceMap(),
      [constantPath]: `export const ${constantName} = ['one', 'two'];\n`,
    });

    expect(actual.status).toBe(1);
    expect(getReportedLineList(actual)).toEqual([
      expect.stringContaining(`${constantPath}: cannot read ${constantName}`),
    ]);
  });

  it.each([THEME_CONSTANT_PATH, LOCALE_CONSTANT_PATH])(
    'fails when %s is missing',
    (constantPath) => {
      const actual = runCopiedParity(omitFileList(prepareConstantSourceMap(), [constantPath]));

      expect(actual.status).toBe(1);
      expect(getReportedLineList(actual)).toEqual([
        expect.stringContaining(`${constantPath}: ENOENT`),
      ]);
    },
  );
});

describe('flat layout', () => {
  it('passes when every locale file has the same keys', () => {
    const messages = { appFrame: prepareAppFrame() };

    expect(runParity({ 'en.json': messages, 'uk.json': messages }).status).toBe(0);
  });

  it('reports a switcher key missing from every locale file', () => {
    const [{ switcher, value }] = SWITCHER_CASE_LIST;
    const messages = { appFrame: prepareAppFrameWithout({ switcher, value }) };
    const actual = runParity({ 'en.json': messages, 'uk.json': messages });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\.json: .*"appFrame\.themeSwitcher\./u),
      expect.stringMatching(/uk\.json: .*"appFrame\.themeSwitcher\./u),
    ]);
  });

  it('reports an empty locale file and a malformed one, each on one line', () => {
    const actual = runParity({
      'en.json': { appFrame: prepareAppFrame() },
      'uk.json': MULTILINE_MALFORMED_SOURCE,
      'fr.json': {},
    });

    expect(actual.status).toBe(1);
    expect(getProblemListOf(actual, 'uk.json')).toEqual([
      expect.stringContaining('is not valid JSON'),
    ]);
    expect(getProblemListOf(actual, 'is empty')).toEqual([expect.stringContaining('fr.json')]);
    expect(getProblemListOf(actual, 'present in')).toEqual([]);
  });

  it('reports the missing locale file and the empty reference file', () => {
    const actual = runParity({ 'en.json': {} });

    expect(actual.status).toBe(1);
    expect(getProblemListOf(actual, 'locale file uk.json is missing entirely')).toHaveLength(1);
    expect(getProblemListOf(actual, 'is empty')).toEqual([
      `${join(MESSAGES_DIR, 'en.json')}: file is empty (another locale has no such file)`,
    ]);
  });

  it('reports the missing reference file and the empty locale file', () => {
    const actual = runParity({ 'uk.json': {} });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      `${MESSAGES_DIR}: reference locale file en.json is missing`,
      `${join(MESSAGES_DIR, 'uk.json')}: file is empty (another locale has no such file)`,
    ]);
  });

  it('reports a section that is empty in one locale file and absent in the other', () => {
    const messages = { appFrame: prepareAppFrame() };
    const actual = runParity({ 'en.json': { ...messages, section: {} }, 'uk.json': messages });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\.json: section "section" is empty/u),
    ]);
  });

  it('reports an array that is empty in one locale file and absent in the other', () => {
    const messages = { appFrame: prepareAppFrame() };
    const actual = runParity({ 'en.json': { ...messages, steps: [] }, 'uk.json': messages });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\.json: array "steps" is empty/u),
    ]);
  });
});

const writeSecondTool = (locale, homePage) => {
  for (const [fileName, content] of Object.entries({
    ...prepareFileMap(),
    [`${locale}/home-page.json`]: homePage,
  })) {
    writeFileSync(
      prepareFixturePath(join('apps', 'second', 'messages', fileName)),
      JSON.stringify(content),
    );
  }
};

describe('texts that two tools share', () => {
  it('passes when both copies are the same', () => {
    writeSecondTool('en', { title: 'Home', subtitle: 'Welcome' });

    expect(runParity(prepareFileMap()).status).toBe(0);
  });

  it.each(['en', 'uk'])('reports a text whose copies differ in %s', (locale) => {
    writeSecondTool(locale, { title: 'Start', subtitle: 'Welcome' });

    const actual = runParity(prepareFileMap());

    expect(actual.status).toBe(1);
    expect(getReportedLineList(actual)).toEqual([
      `${join('apps', 'second', 'messages', locale, 'home-page.json')}: text of "title" differs from ${join(MESSAGES_DIR, locale, 'home-page.json')}`,
    ]);
  });
});

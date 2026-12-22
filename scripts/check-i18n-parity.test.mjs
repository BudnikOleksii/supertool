import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseConstantValueList } from './ops/constant-list.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('check-i18n-parity.mjs', import.meta.url));
const MESSAGES_DIR = join('apps', 'demo', 'messages');
const MULTILINE_MALFORMED_SOURCE = '{\n  "a": x\n}';

const readConstantValueList = (constantName, constantPath) =>
  parseConstantValueList({
    source: readFileSync(new URL(`../${constantPath}`, import.meta.url), 'utf8'),
    constantName,
  });

const THEME_OPTION_LIST = readConstantValueList(
  'THEME_OPTION_LIST',
  'packages/shell/src/components/theme-switcher/constants.ts',
);
const LOCALE_CODE_LIST = readConstantValueList(
  'LOCALE_CODE_LIST',
  'packages/shared/src/constants/locales.ts',
);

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

const prepareNavigation = () => ({
  themeSwitcher: prepareLabelMap(THEME_OPTION_LIST),
  localeSwitcher: prepareLabelMap(LOCALE_CODE_LIST),
});

const prepareNavigationWithout = ({ switcher, value }) => {
  const navigation = prepareNavigation();

  delete navigation[switcher][value];

  return navigation;
};

const prepareFileMap = () => ({
  'en/navigation.json': prepareNavigation(),
  'en/home-page.json': { title: 'Home', subtitle: 'Welcome' },
  'en/sign-in-page.json': { title: 'Sign in', submit: 'Go' },
  'uk/navigation.json': prepareNavigation(),
  'uk/home-page.json': { title: 'Home', subtitle: 'Welcome' },
  'uk/sign-in-page.json': { title: 'Sign in', submit: 'Go' },
});

const omitFileList = (fileMap, omittedFileNameList) =>
  Object.fromEntries(
    Object.entries(fileMap).filter(([fileName]) => !omittedFileNameList.includes(fileName)),
  );

const convertToSource = (content) =>
  typeof content === 'string' ? content : JSON.stringify(content);

let fixtureRoot = '';

const runParity = (fileMap) => {
  for (const [fileName, content] of Object.entries(fileMap)) {
    const filePath = join(fixtureRoot, MESSAGES_DIR, fileName);

    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, convertToSource(content));
  }

  const { status, stdout, stderr } = spawnSync(execPath, [SCRIPT_PATH], {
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
      'fr/navigation.json': prepareNavigation(),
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
      'fr/navigation.json': prepareNavigation(),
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

describe('switcher constants', () => {
  it.each(SWITCHER_CASE_LIST)(
    'reports $constantName value "$value" without a message key',
    ({ constantName, switcher, value }) => {
      const navigation = prepareNavigationWithout({ switcher, value });
      const actual = runParity({
        ...prepareFileMap(),
        'en/navigation.json': navigation,
        'uk/navigation.json': navigation,
      });

      expect(actual.status).toBe(1);
      expect(actual.problemList).toHaveLength(2);

      for (const [index, locale] of ['en', 'uk'].entries()) {
        const problem = actual.problemList[index];

        expect(problem).toContain(join(MESSAGES_DIR, locale, 'navigation.json'));
        expect(problem).toContain(constantName);
        expect(problem).toContain(`"${value}"`);
        expect(problem).toContain(`"navigation.${switcher}.${value}"`);
      }
    },
  );

  it('reports every expected key when no locale has the navigation file', () => {
    const actual = runParity(
      omitFileList(prepareFileMap(), ['en/navigation.json', 'uk/navigation.json']),
    );

    expect(actual.status).toBe(1);
    expect(actual.problemList).toHaveLength(SWITCHER_CASE_LIST.length * 2);

    for (const { switcher, value } of SWITCHER_CASE_LIST) {
      expect(getProblemListOf(actual, `"navigation.${switcher}.${value}"`)).toHaveLength(2);
    }
  });

  it('reports only the parse error for a malformed navigation file', () => {
    const actual = runParity({
      ...prepareFileMap(),
      'uk/navigation.json': MULTILINE_MALFORMED_SOURCE,
    });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/uk\/navigation\.json: .*is not valid JSON/u),
    ]);
  });
});

describe('flat layout', () => {
  it('passes when every locale file has the same keys', () => {
    const messages = { navigation: prepareNavigation() };

    expect(runParity({ 'en.json': messages, 'uk.json': messages }).status).toBe(0);
  });

  it('reports a switcher key missing from every locale file', () => {
    const [{ switcher, value }] = SWITCHER_CASE_LIST;
    const messages = { navigation: prepareNavigationWithout({ switcher, value }) };
    const actual = runParity({ 'en.json': messages, 'uk.json': messages });

    expect(actual.status).toBe(1);
    expect(actual.problemList).toEqual([
      expect.stringMatching(/en\.json: .*"navigation\.themeSwitcher\./u),
      expect.stringMatching(/uk\.json: .*"navigation\.themeSwitcher\./u),
    ]);
  });

  it('reports an empty locale file and a malformed one, each on one line', () => {
    const actual = runParity({
      'en.json': { navigation: prepareNavigation() },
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
});

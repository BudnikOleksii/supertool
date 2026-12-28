import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { CHECK_KIND, CHECK_LIST } from '../rules/registry.mjs';
import {
  checkFixtures,
  FIXTURE_KIND,
  formatFixtureResult,
  getCaseProblem,
  getCheckProblemList,
  listFixtureIds,
  main,
  prepareCaseListReader,
} from './fixture-harness.mjs';
import { FIXTURE_ROOT } from './paths.mjs';

const CHECK_ID = 'contour/no-unsanctioned-disable';
const OTHER_ID = 'contour-fixture/marker';
const OWN_VIOLATION = { ruleId: CHECK_ID, message: 'own' };
const OTHER_VIOLATION = { ruleId: OTHER_ID, message: 'other' };
const BAD_CASE = { kind: FIXTURE_KIND.BAD, name: 'bad-case', violationList: [OWN_VIOLATION] };
const GOOD_CASE = { kind: FIXTURE_KIND.GOOD, name: 'good-case', violationList: [] };

describe('getCaseProblem', () => {
  it('accepts a bad fixture that yields an error of its rule', () => {
    expect(getCaseProblem({ checkId: CHECK_ID, ...BAD_CASE })).toBeUndefined();
  });

  it('rejects a bad fixture that yields no error', () => {
    expect(getCaseProblem({ checkId: CHECK_ID, ...BAD_CASE, violationList: [] })).toContain(
      'false green',
    );
  });

  it('rejects a bad fixture that yields only an error of another rule', () => {
    const actual = getCaseProblem({
      checkId: CHECK_ID,
      ...BAD_CASE,
      violationList: [OTHER_VIOLATION],
    });

    expect(actual).toContain('false green');
  });

  it('accepts a good fixture that yields nothing', () => {
    expect(getCaseProblem({ checkId: CHECK_ID, ...GOOD_CASE })).toBeUndefined();
  });

  it.each([[OWN_VIOLATION], [OTHER_VIOLATION]])(
    'rejects a good fixture that yields an error of any rule',
    (violation) => {
      const actual = getCaseProblem({
        checkId: CHECK_ID,
        ...GOOD_CASE,
        violationList: [violation],
      });

      expect(actual).toContain(violation.ruleId);
    },
  );
});

describe('getCheckProblemList', () => {
  it('passes with a failing bad fixture and a passing good one', () => {
    expect(getCheckProblemList({ checkId: CHECK_ID, caseList: [BAD_CASE, GOOD_CASE] })).toEqual([]);
  });

  it('fails a check that has no fixtures at all', () => {
    expect(getCheckProblemList({ checkId: CHECK_ID, caseList: [] })).toHaveLength(2);
  });

  it.each([[[BAD_CASE]], [[GOOD_CASE]]])('fails a check that has only one kind', (caseList) => {
    expect(getCheckProblemList({ checkId: CHECK_ID, caseList })).toHaveLength(1);
  });
});

describe('checkFixtures', () => {
  const check = { id: CHECK_ID, kind: CHECK_KIND.LINT };

  it('is green when every check holds', async () => {
    const actual = await checkFixtures({
      checkList: [check],
      fixtureIdList: [CHECK_ID],
      getCaseList: () => ({ caseList: [BAD_CASE, GOOD_CASE] }),
    });

    expect(actual.problemList).toEqual([]);
    expect(formatFixtureResult(actual)).toContain('ok  ');
  });

  it('fails for a registered check without fixtures', async () => {
    const actual = await checkFixtures({
      checkList: [check],
      fixtureIdList: [],
      getCaseList: () => ({ caseList: [] }),
    });

    expect(actual.problemList).toHaveLength(2);
    expect(formatFixtureResult(actual)).toContain('FAIL');
  });

  it('fails for fixtures of a check that is not registered', async () => {
    const actual = await checkFixtures({
      checkList: [check],
      fixtureIdList: [CHECK_ID, 'contour/forgotten'],
      getCaseList: () => ({ caseList: [BAD_CASE, GOOD_CASE] }),
    });

    expect(actual.problemList).toHaveLength(1);
    expect(actual.problemList.at(0)).toContain('contour/forgotten');
  });

  it('fails for an unexpected diagnostic the reader reports', async () => {
    const actual = await checkFixtures({
      checkList: [check],
      fixtureIdList: [CHECK_ID],
      getCaseList: () => ({ caseList: [BAD_CASE, GOOD_CASE], problemList: ['parse error'] }),
    });

    expect(actual.problemList).toEqual(['parse error']);
  });

  it('reports the problems of every check, wherever it is in the list', async () => {
    const checkIdList = ['contour/first', 'contour/middle', 'contour/last'];

    const actual = await checkFixtures({
      checkList: checkIdList.map((id) => ({ id, kind: CHECK_KIND.LINT })),
      fixtureIdList: checkIdList,
      getCaseList: ({ id }) => ({
        caseList: [{ ...BAD_CASE, violationList: [{ ruleId: id, message: 'own' }] }, GOOD_CASE],
        problemList: [`problem of ${id}`],
      }),
    });

    expect(actual.problemList).toEqual(checkIdList.map((id) => `problem of ${id}`));
  });
});

describe('the committed fixtures of one check, linted by oxlint', () => {
  const temporaryDirectoryList = [];

  const copyFixtureRoot = () => {
    const directory = mkdtempSync(join(tmpdir(), 'supertool-contour-test-'));

    temporaryDirectoryList.push(directory);
    cpSync(join(FIXTURE_ROOT, CHECK_ID), join(directory, CHECK_ID), { recursive: true });

    return directory;
  };

  const checkList = CHECK_LIST.filter(({ id }) => id === CHECK_ID);

  const listProblems = async (fixtureRoot) => {
    const { problemList } = await checkFixtures({
      checkList,
      fixtureIdList: listFixtureIds(fixtureRoot),
      getCaseList: prepareCaseListReader(fixtureRoot),
    });

    return problemList;
  };

  afterEach(() => {
    temporaryDirectoryList
      .splice(0)
      .forEach((directory) => rmSync(directory, { recursive: true, force: true }));
  });

  it('are green before a test changes them', async () => {
    await expect(listProblems(copyFixtureRoot())).resolves.toEqual([]);
  });

  it('make the gate exit with 0 only while they are green', async () => {
    const fixtureRoot = copyFixtureRoot();

    await expect(main({ checkList, fixtureRoot })).resolves.toBe(0);

    writeFileSync(join(fixtureRoot, CHECK_ID, 'bad', 'clean.ts'), 'export const value = 1;\n');

    await expect(main({ checkList, fixtureRoot })).resolves.toBe(1);
  });

  it('go red when a bad fixture stops violating its rule', async () => {
    const fixtureRoot = copyFixtureRoot();

    writeFileSync(join(fixtureRoot, CHECK_ID, 'bad', 'clean.ts'), 'export const value = 1;\n');

    const actual = await listProblems(fixtureRoot);

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain('bad fixture "clean"');
  });

  it('go red when a good fixture violates the rule', async () => {
    const fixtureRoot = copyFixtureRoot();

    writeFileSync(join(fixtureRoot, CHECK_ID, 'good', 'dirty.ts'), '/* oxlint-disable */\n');

    const actual = await listProblems(fixtureRoot);

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain('good fixture "dirty"');
  });

  it('go red when a good fixture has a violation of another architecture rule', async () => {
    const fixtureRoot = copyFixtureRoot();

    writeFileSync(join(fixtureRoot, CHECK_ID, 'good', 'marked.ts'), 'contourFixtureViolation();\n');

    const actual = await listProblems(fixtureRoot);

    expect(actual.at(0)).toContain(OTHER_ID);
  });

  it('go red when a fixture does not parse', async () => {
    const fixtureRoot = copyFixtureRoot();

    writeFileSync(join(fixtureRoot, CHECK_ID, 'good', 'broken.ts'), 'const = ;\n');

    const actual = await listProblems(fixtureRoot);

    expect(actual.at(0)).toContain('unexpected diagnostic');
  });

  it('go red when the fixtures of a check are removed', async () => {
    const fixtureRoot = copyFixtureRoot();

    rmSync(join(fixtureRoot, CHECK_ID), { recursive: true });

    await expect(listProblems(fixtureRoot)).resolves.toHaveLength(2);
  });

  it('go red for a fixture directory of a check nobody registered', async () => {
    const fixtureRoot = copyFixtureRoot();

    mkdirSync(join(fixtureRoot, 'contour', 'forgotten', 'bad'), { recursive: true });

    const actual = await listProblems(fixtureRoot);

    expect(actual.at(0)).toContain('contour/forgotten');
  });

  it('lint a directory case with that directory as the working directory', async () => {
    const fixtureRoot = copyFixtureRoot();
    const caseDirectory = join(
      fixtureRoot,
      CHECK_ID,
      'good',
      'miniature-repo',
      'packages',
      'legacy',
    );
    const optionsPath = join(fixtureRoot, CHECK_ID, 'options.json');
    const entry = { rule: OTHER_ID, file: 'packages/legacy/a.ts', reason: 'relative to the case' };

    mkdirSync(caseDirectory, { recursive: true });
    writeFileSync(
      join(caseDirectory, 'a.ts'),
      `// oxlint-disable-next-line ${OTHER_ID}\ncontourFixtureViolation();\n`,
    );
    writeFileSync(optionsPath, JSON.stringify([{ allowList: [entry] }]));

    const actual = await listProblems(fixtureRoot);

    expect(actual.some((problem) => problem.includes('miniature-repo'))).toBe(false);
    expect(actual.some((problem) => problem.includes('allow-listed-disable'))).toBe(true);
  });

  it('report a file of a directory case that does not parse', async () => {
    const fixtureRoot = copyFixtureRoot();
    const caseDirectory = join(fixtureRoot, CHECK_ID, 'good', 'broken-case');

    mkdirSync(caseDirectory, { recursive: true });
    writeFileSync(join(caseDirectory, 'a.ts'), 'const = ;\n');

    const actual = await listProblems(fixtureRoot);

    expect(actual.at(0)).toContain('good/broken-case/a.ts');
  });

  it('treat a directory as one case', async () => {
    const fixtureRoot = copyFixtureRoot();
    const caseDirectory = join(fixtureRoot, CHECK_ID, 'bad', 'nested-case', 'src');

    mkdirSync(caseDirectory, { recursive: true });
    writeFileSync(join(caseDirectory, 'a.ts'), '// oxlint-disable\n');
    writeFileSync(join(caseDirectory, 'b.ts'), 'export const value = 1;\n');

    await expect(listProblems(fixtureRoot)).resolves.toEqual([]);
  });
});

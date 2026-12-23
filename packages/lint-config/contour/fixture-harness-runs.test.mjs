import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CHECK_KIND } from '../rules/registry.mjs';
import { main } from './fixture-harness.mjs';
import { runArchitectureLint } from './oxlint-runner.mjs';

const { CORE_COUNT } = vi.hoisted(() => ({ CORE_COUNT: 2 }));

vi.mock('node:os', async (importOriginal) => ({
  ...(await importOriginal()),
  availableParallelism: () => CORE_COUNT,
}));

vi.mock('./oxlint-runner.mjs', () => ({ runArchitectureLint: vi.fn() }));

const CHECK_ID_LIST = ['contour/first', 'contour/second', 'contour/third'];
const RUN_DURATION_MS = 5;
const CRASH = new Error('oxlint crashed');
const CLEAN_RESULT = { violationList: [], unexpectedList: [] };

const checkList = CHECK_ID_LIST.map((id) => ({ id, kind: CHECK_KIND.LINT }));

const prepareFixtureRoot = () => {
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'supertool-harness-runs-test-'));

  CHECK_ID_LIST.forEach((checkId) => {
    ['bad', 'good'].forEach((kind) => {
      mkdirSync(join(fixtureRoot, checkId, kind, 'directory-case'), { recursive: true });
      writeFileSync(join(fixtureRoot, checkId, kind, 'file-case.ts'), '');
    });
  });

  return fixtureRoot;
};

describe('the oxlint runs of one pass', () => {
  let fixtureRoot = '';

  beforeEach(() => {
    fixtureRoot = prepareFixtureRoot();
  });

  afterEach(() => {
    rmSync(fixtureRoot, { recursive: true, force: true });
    vi.mocked(runArchitectureLint).mockReset();
  });

  it('are as many at once as the machine has cores, and never more', async () => {
    let running = 0;
    let highest = 0;

    vi.mocked(runArchitectureLint).mockImplementation(async () => {
      running += 1;
      highest = Math.max(highest, running);
      await wait(RUN_DURATION_MS);
      running -= 1;

      return CLEAN_RESULT;
    });

    await main({ checkList, fixtureRoot });

    expect(vi.mocked(runArchitectureLint).mock.calls.length).toBeGreaterThan(CORE_COUNT);
    expect(highest).toBe(CORE_COUNT);
  });

  it.each([
    ['the run over the file cases', 'contour/first'],
    ['the run over a directory case', 'contour/first/bad/directory-case'],
  ])('leave no temporary directory behind when %s crashes', async (_name, crashingPath) => {
    const configPathList = [];

    vi.mocked(runArchitectureLint).mockImplementation(async ({ cwd, configPath }) => {
      configPathList.push(configPath);

      if (cwd === join(fixtureRoot, crashingPath)) {
        throw CRASH;
      }

      await wait(RUN_DURATION_MS);

      return CLEAN_RESULT;
    });

    await expect(main({ checkList, fixtureRoot })).rejects.toThrow(CRASH);

    expect(configPathList.filter((configPath) => existsSync(configPath))).toEqual([]);
    expect(new Set(configPathList).size).toBe(CHECK_ID_LIST.length);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { listChangedScriptList, listCiScriptNameList, readCiWorkflow } from './ci-scripts.mjs';
import { REPO_ROOT } from './config.mjs';

// The root scripts that ci.yml runs today, and `prepare`, which `pnpm install` runs.
const CI_ROOT_SCRIPT_LIST = [
  'ai:check',
  'build',
  'build:packages',
  'check:pinned-versions',
  'fmt:check',
  'i18n:parity',
  'lint',
  'lint:arch',
  'lint:arch:fixtures',
  'prepare',
  'stylelint',
  'test',
  'test:e2e',
  'type-check',
];

describe('listCiScriptNameList', () => {
  it('finds every root script that ci.yml runs', () => {
    const { scripts } = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
    const nameList = listCiScriptNameList(readCiWorkflow());

    expect(
      Object.keys(scripts)
        .filter((name) => nameList.includes(name))
        .toSorted(),
    ).toEqual(CI_ROOT_SCRIPT_LIST);
  });

  it('sees every pnpm command of ci.yml, except those of one package', () => {
    const commandList = [
      ...readCiWorkflow().matchAll(/^\s*(?:- )?(?:run: )?pnpm (?<rest>.+)$/gmu),
    ].map(({ groups }) => groups.rest);
    const unseenList = commandList.filter(
      (rest) => !rest.startsWith('--filter ') && !/^(?:run )?[a-z]/u.test(rest),
    );

    expect(commandList.length).toBeGreaterThan(CI_ROOT_SCRIPT_LIST.length - 1);
    expect(unseenList).toEqual([]);
  });

  it('reads the short and the long form, with arguments, and adds the pre and post scripts', () => {
    const nameList = listCiScriptNameList('run: |\n  pnpm lint:arch --x\n  pnpm run build\n');

    expect(nameList).toEqual(
      expect.arrayContaining(['lint:arch', 'prelint:arch', 'postlint:arch', 'build', 'prebuild']),
    );
    expect(nameList).not.toContain('run');
  });
});

describe('listChangedScriptList', () => {
  const scriptNameList = ['lint', 'test'];

  it.each([
    ['{"scripts":{"lint":"a","test":"b"}}', '{"scripts":{"test":"b","lint":"a","dev":"c"}}', []],
    ['{"scripts":{"lint":"a"}}', '{"scripts":{"lint":"a","test":"b"}}', ['test']],
    ['{"scripts":{"lint":"a"}}', '{}', ['lint']],
    ['{"scripts":{"lint":"a"}}', null, null],
    ['not json', '{}', null],
  ])('%s → %s: %j', (baseText, headText, expected) => {
    expect(listChangedScriptList({ baseText, headText, scriptNameList })).toEqual(expected);
  });
});

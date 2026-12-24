import { describe, expect, it } from 'vitest';

import { listChangedScriptList, listCiScriptNameList } from './ci-scripts.mjs';

describe('listCiScriptNameList', () => {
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

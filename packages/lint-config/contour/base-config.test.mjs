import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runArchitectureLint } from './oxlint-runner.mjs';
import { LINT_CONFIG_ROOT } from './paths.mjs';

const BASE_CONFIG_PATH = join(LINT_CONFIG_ROOT, 'configs', 'base.json');
const RULE_CODE_LIST = ['eslint(func-style)', 'eslint(no-warning-comments)'];
const SOURCE_BY_FILE = {
  'arrow.ts': 'export const getOne = () => 1;\n',
  'declaration.ts': 'export function getOne() {\n  return 1;\n}\n',
  'fixme.ts': '// FIXME: later\nexport const one = 1;\n',
  'todo-inside.ts': '// The word todo inside a sentence is fine\nexport const one = 1;\n',
  'todo.ts': '// TODO: later\nexport const one = 1;\n',
  'xxx.ts': '// XXX later\nexport const one = 1;\n',
};

describe('the conventions that base.json pins with explicit options', () => {
  let directory = '';

  beforeAll(() => {
    directory = realpathSync(mkdtempSync(join(tmpdir(), 'base-config-')));

    Object.entries(SOURCE_BY_FILE).forEach(([file, source]) => {
      writeFileSync(join(directory, file), source);
    });
  });

  afterAll(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('rejects a function declaration and a comment that starts with todo, fixme or xxx', async () => {
    const { unexpectedList } = await runArchitectureLint({
      cwd: directory,
      configPath: BASE_CONFIG_PATH,
      pathList: ['.'],
    });
    const actual = unexpectedList.flatMap(({ file, message }) =>
      RULE_CODE_LIST.filter((code) => message.startsWith(code)).map((code) => `${file} ${code}`),
    );

    expect(actual.toSorted()).toEqual([
      'declaration.ts eslint(func-style)',
      'fixme.ts eslint(no-warning-comments)',
      'todo.ts eslint(no-warning-comments)',
      'xxx.ts eslint(no-warning-comments)',
    ]);
  });
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE } from './cli.mjs';
import { readEnvNameList } from './redact.mjs';
import { createTestConfig, OTHER_PROJECT } from './testing/fixtures.mjs';

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createRoot = (textByPath = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-redact-'));

  rootList.push(root);
  mkdirSync(join(root, 'api'));

  for (const [path, text] of Object.entries(textByPath)) {
    writeFileSync(join(root, path), text);
  }

  return root;
};

const createConfig = (envExamplePaths) =>
  createTestConfig({ project: { ...OTHER_PROJECT, envExamplePaths } });

describe('readEnvNameList (T-135)', () => {
  it('reads the names of every file that the config names', () => {
    const root = createRoot({
      '.env.example': '# comment\nDB_PASSWORD=\n',
      'api/.env.example': 'export API_TOKEN=x\n',
      'other.example': 'UNNAMED_KEY=\n',
    });

    expect(readEnvNameList(createConfig(['.env.example', 'api/.env.example']), root)).toEqual([
      'DB_PASSWORD',
      'API_TOKEN',
    ]);
  });

  it('has no names when the config says that there is no file', () => {
    expect(readEnvNameList(createConfig([]), createRoot())).toEqual([]);
  });

  it('stops when a file that the config names is missing, so no value is left in silence', () => {
    const root = createRoot({ '.env.example': 'DB_PASSWORD=\n' });

    expect(() => readEnvNameList(createConfig(['.env.example', 'api/.env.example']), root)).toThrow(
      expect.objectContaining({
        code: 'invalid-config',
        exitCode: EXIT_CODE.USAGE,
        message: expect.stringMatching(/project\.envExamplePaths.*"api\/\.env\.example"/),
      }),
    );
  });
});

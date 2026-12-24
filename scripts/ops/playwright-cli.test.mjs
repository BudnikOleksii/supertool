import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DEFAULT_CONFIG_PATH = '.playwright/cli.config.json';
const DOCUMENTED_COMMAND_LIST = [
  'open',
  'close',
  'goto',
  'fill',
  'click',
  'eval',
  'resize',
  'snapshot',
  'screenshot',
];
const COMMAND_TIMEOUT_MS = 60_000;

const runPlaywrightCli = (argumentList) =>
  spawnSync('pnpm', ['--silent', 'playwright-cli', ...argumentList], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });

describe('pnpm playwright-cli', () => {
  it(
    'starts from the root and has every command that visual-qa.md names',
    () => {
      const { status, stdout } = runPlaywrightCli(['--help']);
      const commandList = [...stdout.matchAll(/^ {2}(?<name>[a-z][a-z-]*)/gm)].map(
        ({ groups }) => groups.name,
      );

      expect(status).toBe(0);
      expect(commandList).toEqual(expect.arrayContaining(DOCUMENTED_COMMAND_LIST));
    },
    COMMAND_TIMEOUT_MS,
  );

  it(
    'reads the config of apps/e2e by default, which chooses the bundled Chromium',
    () => {
      const { status, stdout } = runPlaywrightCli(['open', '--help']);
      const config = JSON.parse(
        readFileSync(join(REPO_ROOT, 'apps', 'e2e', DEFAULT_CONFIG_PATH), 'utf8'),
      );

      expect(status).toBe(0);
      expect(stdout).toContain(`defaults to ${DEFAULT_CONFIG_PATH}`);
      expect(config.browser.browserName).toBe('chromium');
    },
    COMMAND_TIMEOUT_MS,
  );
});

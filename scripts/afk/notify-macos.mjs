import { spawnSync } from 'node:child_process';
import process, { argv, platform, stderr } from 'node:process';
import { parseArgs } from 'node:util';

import { EXIT_CODE } from './cli.mjs';
import { FIRST_ARGUMENT_INDEX } from './constants.mjs';

const MACOS_PLATFORM = 'darwin';
const DEFAULT_TITLE = 'afk';
const OSASCRIPT_LINE_LIST = [
  'on run argv',
  'display notification (item 2 of argv) with title (item 1 of argv)',
  'end run',
];

export const buildOsascriptArgList = ({ title, message }) => [
  ...OSASCRIPT_LINE_LIST.flatMap((line) => ['-e', line]),
  title,
  message,
];

export const notifyMacos = (
  { title = DEFAULT_TITLE, message },
  { currentPlatform = platform, run = spawnSync, writeError = (text) => stderr.write(text) } = {},
) => {
  if (currentPlatform !== MACOS_PLATFORM) {
    writeError(`notify-macos: not macOS (${currentPlatform}), skipped: ${title}: ${message}\n`);

    return { sent: false, reason: 'not-macos' };
  }

  const result = run('osascript', buildOsascriptArgList({ title, message }), { stdio: 'ignore' });

  if (result.error !== undefined || result.status !== EXIT_CODE.OK) {
    writeError(`notify-macos: osascript failed: ${result.error?.message ?? result.status}\n`);

    return { sent: false, reason: 'osascript-failed' };
  }

  return { sent: true };
};

export const main = (argList, options) => {
  const { values } = parseArgs({
    args: argList,
    options: { title: { type: 'string' }, message: { type: 'string' } },
  });

  if (values.message === undefined) {
    throw new Error('usage: notify-macos.mjs --message <text> [--title <text>]');
  }

  return notifyMacos({ title: values.title, message: values.message }, options);
};

if (import.meta.main) {
  try {
    main(argv.slice(FIRST_ARGUMENT_INDEX));
  } catch (error) {
    stderr.write(`${error.message}\n`);
    process.exitCode = EXIT_CODE.USAGE;
  }
}

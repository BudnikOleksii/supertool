import { describe, expect, it, vi } from 'vitest';

import { buildOsascriptArgList, main, notifyMacos } from './notify-macos.mjs';

describe('buildOsascriptArgList', () => {
  it('passes title and message as script arguments, never inside the script text', () => {
    const argList = buildOsascriptArgList({
      title: 'afk team-lead-1',
      message: String.raw`needs "approved" on #12\ end tell`,
    });

    expect(argList).toEqual([
      '-e',
      'on run argv',
      '-e',
      'display notification (item 2 of argv) with title (item 1 of argv)',
      '-e',
      'end run',
      'afk team-lead-1',
      String.raw`needs "approved" on #12\ end tell`,
    ]);
  });
});

describe('notifyMacos', () => {
  it('runs osascript on macOS', () => {
    const run = vi.fn(() => ({ status: 0 }));
    const result = notifyMacos(
      { title: 't', message: 'm' },
      { currentPlatform: 'darwin', run, writeError: vi.fn() },
    );

    expect(result).toEqual({ sent: true });
    expect(run).toHaveBeenCalledWith(
      'osascript',
      buildOsascriptArgList({ title: 't', message: 'm' }),
      {
        stdio: 'ignore',
      },
    );
  });

  it('is a no-op with a note on stderr elsewhere', () => {
    const run = vi.fn();
    const writeError = vi.fn();
    const result = notifyMacos(
      { title: 't', message: 'm' },
      { currentPlatform: 'linux', run, writeError },
    );

    expect(result).toEqual({ sent: false, reason: 'not-macos' });
    expect(run).not.toHaveBeenCalled();
    expect(writeError).toHaveBeenCalledWith('notify-macos: not macOS (linux), skipped: t: m\n');
  });

  it('reports a failing osascript without throwing', () => {
    const writeError = vi.fn();
    const result = notifyMacos(
      { title: 't', message: 'm' },
      { currentPlatform: 'darwin', run: () => ({ status: 1 }), writeError },
    );

    expect(result).toEqual({ sent: false, reason: 'osascript-failed' });
    expect(writeError).toHaveBeenCalledOnce();
  });
});

describe('main', () => {
  it('reads --title and --message', () => {
    const run = vi.fn(() => ({ status: 0 }));

    main(['--title', 'afk', '--message', 'stop: kill switch'], {
      currentPlatform: 'darwin',
      run,
    });

    expect(run.mock.calls[0][1].slice(-2)).toEqual(['afk', 'stop: kill switch']);
  });

  it('uses the default title', () => {
    const run = vi.fn(() => ({ status: 0 }));

    main(['--message', 'hello'], { currentPlatform: 'darwin', run });

    expect(run.mock.calls[0][1].slice(-2)).toEqual(['afk', 'hello']);
  });

  it('refuses a call without a message', () => {
    expect(() => main(['--title', 'afk'])).toThrow(/usage/);
  });
});

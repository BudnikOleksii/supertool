import { parseArgs } from 'node:util';
import { describe, expect, it } from 'vitest';

import {
  AfkError,
  createRefusal,
  createUsageError,
  EXIT_CODE,
  parseItemNumber,
  runMain,
} from './cli.mjs';

describe('exit codes', () => {
  it('are distinct and stable', () => {
    expect(EXIT_CODE).toEqual({ OK: 0, FAILURE: 1, USAGE: 2, REFUSED: 3, PENDING: 4 });
  });
});

describe('runMain', () => {
  it('returns the output and exit code 0 by default', async () => {
    expect(await runMain(async (argList) => ({ output: { argList } }), ['a'])).toEqual({
      output: { argList: ['a'] },
      exitCode: EXIT_CODE.OK,
    });
  });

  it('keeps an explicit exit code', async () => {
    const { exitCode } = await runMain(
      async () => ({ output: {}, exitCode: EXIT_CODE.PENDING }),
      [],
    );

    expect(exitCode).toBe(EXIT_CODE.PENDING);
  });

  it('turns a refusal into JSON with exit code 3', async () => {
    const result = await runMain(async () => {
      throw createRefusal('human-only-label', 'no', { label: 'approved' });
    }, []);

    expect(result).toEqual({
      output: {
        ok: false,
        error: { code: 'human-only-label', message: 'no', details: { label: 'approved' } },
      },
      exitCode: EXIT_CODE.REFUSED,
    });
  });

  it('turns a usage error into exit code 2 and anything else into exit code 1', async () => {
    const usage = await runMain(async () => {
      throw createUsageError('bad flag');
    }, []);
    const unexpected = await runMain(async () => {
      throw new TypeError('boom');
    }, []);

    expect(usage.exitCode).toBe(EXIT_CODE.USAGE);
    expect(unexpected).toEqual({
      output: { ok: false, error: { code: 'unexpected', message: 'boom' } },
      exitCode: EXIT_CODE.FAILURE,
    });
  });
});

describe('unknown flags', () => {
  it('are usage errors', async () => {
    const result = await runMain(
      async (argList) => {
        parseArgs({ args: argList, options: {} });

        return { output: {} };
      },
      ['--surprise'],
    );

    expect(result.exitCode).toBe(EXIT_CODE.USAGE);
    expect(result.output.error.code).toBe('usage');
  });
});

describe('parseItemNumber', () => {
  it('accepts positive integers only', () => {
    expect(parseItemNumber('62', 'pr')).toBe(62);

    for (const value of ['0', '-1', '1.5', 'abc', undefined]) {
      expect(() => parseItemNumber(value, 'pr')).toThrowError(AfkError);
    }
  });
});

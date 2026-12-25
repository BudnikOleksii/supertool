import { describe, expect, it } from 'vitest';

import {
  BUILD_ENVIRONMENT_DEFAULTS,
  FLAG,
  formatBusyPortReason,
  formatFailure,
  parseRunArgumentList,
  parseSeconds,
  prepareBuildEnvironment,
} from './e2e-run.mjs';

const FALLBACK_MS = 1_800_000;

describe('e2e run options', () => {
  it('keeps the runner flags out of the Playwright arguments', () => {
    const actual = parseRunArgumentList([
      FLAG.KEEP_STACK,
      'src/specs/auth.spec.ts',
      FLAG.BUILD,
      '--update-snapshots',
    ]);

    expect(actual).toEqual({
      keepStack: true,
      build: true,
      playwrightArgumentList: ['src/specs/auth.spec.ts', '--update-snapshots'],
    });
  });

  it('removes the stack and skips the build by default', () => {
    expect(parseRunArgumentList([])).toEqual({
      keepStack: false,
      build: false,
      playwrightArgumentList: [],
    });
  });

  it('reads a number of seconds and falls back on anything else', () => {
    expect(parseSeconds('90', FALLBACK_MS)).toBe(90_000);
    expect(parseSeconds('0', FALLBACK_MS)).toBe(0);
    expect(parseSeconds(undefined, FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('', FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('soon', FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('-5', FALLBACK_MS)).toBe(FALLBACK_MS);
  });

  it('fills build placeholders only for variables that are not set', () => {
    const actual = prepareBuildEnvironment({ DATABASE_URL: 'postgres://real', PATH: '/bin' });

    expect(actual.DATABASE_URL).toBe('postgres://real');
    expect(actual.BETTER_AUTH_SECRET).toBe(BUILD_ENVIRONMENT_DEFAULTS.BETTER_AUTH_SECRET);
    expect(actual.PATH).toBe('/bin');
  });

  it('treats an empty variable as not set', () => {
    const actual = prepareBuildEnvironment({ SEED_OPERATOR_PASSWORD: '' });

    expect(actual.SEED_OPERATOR_PASSWORD).toBe(BUILD_ENVIRONMENT_DEFAULTS.SEED_OPERATOR_PASSWORD);
  });

  it('gives one-line failure reasons with the command to run by hand', () => {
    expect(formatFailure(formatBusyPortReason([3000]))).toBe(
      'e2e: port 3000 is in use by another process (see: lsof -nP -iTCP:3000 -sTCP:LISTEN); stop it first. By hand: pnpm test:e2e',
    );
    expect(formatBusyPortReason([3000, 3001])).toContain('ports 3000, 3001 are in use');
  });
});

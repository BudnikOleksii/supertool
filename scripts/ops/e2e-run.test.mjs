import process from 'node:process';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BUILD_ENVIRONMENT_DEFAULTS,
  FLAG,
  formatBusyPortReason,
  formatFailure,
  formatUnknownSlotReason,
  getForeignBuildReason,
  getPortSlot,
  parseRunArgumentList,
  parseSeconds,
  prepareBuildEnvironment,
  runE2eSuite,
} from './e2e-run.mjs';

const FALLBACK_MS = 1_800_000;

const buildManifest = (apiUrl, indent) =>
  JSON.stringify(
    { rewrites: [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }] },
    undefined,
    indent,
  );

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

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

describe('port slots of the e2e run (#312)', () => {
  it.each([undefined, '', '1'])(
    'uses the ports, the lock and the project of today for %j',
    (value) => {
      expect(getPortSlot(value)).toEqual({
        name: '1',
        lockName: 'devserver',
        projectName: 'supertool-e2e',
        apiUrl: 'http://localhost:3001',
        appPortList: [3000, 3001, 3002],
        stackPortList: [5433, 3200],
        portEnvironment: {
          E2E_WEB_PORT: '3000',
          E2E_API_PORT: '3001',
          E2E_HEALTH_AND_FOOD_PORT: '3002',
          E2E_POSTGRES_PORT: '5433',
          E2E_BROWSER_PORT: '3200',
        },
      });
    },
  );

  it('shares no port, lock or project between the slots', () => {
    const first = getPortSlot('1');
    const second = getPortSlot('2');
    const portList = [
      ...first.appPortList,
      ...first.stackPortList,
      ...second.appPortList,
      ...second.stackPortList,
    ];

    expect(new Set(portList).size).toBe(portList.length);
    expect(second.lockName).toBe('devserver-2');
    expect(second.projectName).toBe('supertool-e2e-2');
    expect(second.apiUrl).toBe('http://localhost:3101');
    expect(Object.values(second.portEnvironment)).toEqual(['3100', '3101', '3102', '5533', '3300']);
  });

  it.each(['0', '3', '02', ' 2', 'two'])('knows no slot %j', (value) => {
    expect(getPortSlot(value)).toBeUndefined();
    expect(formatUnknownSlotReason(value)).toBe(
      `SUPERTOOL_PORT_SLOT="${value}" is not a port slot; use 1 or 2`,
    );
  });

  it('stops before Docker and the build when the slot is unknown', async () => {
    vi.stubEnv('SUPERTOOL_PORT_SLOT', '3');
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

    await expect(runE2eSuite(['--build'])).resolves.toBe(1);
    expect(write.mock.calls).toEqual([
      ['e2e: SUPERTOOL_PORT_SLOT="3" is not a port slot; use 1 or 2. By hand: pnpm test:e2e\n'],
    ]);
  });

  it.each([undefined, 2])('accepts a build for its own API only (indent %j)', (indent) => {
    const slot = getPortSlot('2');

    expect(
      getForeignBuildReason({
        appName: 'money-tracker',
        manifest: buildManifest('http://localhost:3101', indent),
        slot,
      }),
    ).toBeUndefined();
    expect(
      getForeignBuildReason({
        appName: 'health-and-food',
        manifest: buildManifest('http://localhost:3001', indent),
        slot,
      }),
    ).toBe('health-and-food is not built for the API of port slot 2 (http://localhost:3101)');
  });

  it('refuses to run without a build', () => {
    expect(
      getForeignBuildReason({
        appName: 'money-tracker',
        manifest: undefined,
        slot: getPortSlot('1'),
      }),
    ).toContain('not built');
  });
});

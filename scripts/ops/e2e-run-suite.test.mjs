import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runE2eSuite } from './e2e-run.mjs';
import { acquireLock } from './machine-lock.mjs';

vi.mock('node:child_process', { spy: true });
vi.mock('node:fs', { spy: true });
vi.mock('node:net', () => ({
  connect: () => {
    const socket = Object.assign(new EventEmitter(), { setTimeout: vi.fn(), destroy: vi.fn() });

    process.nextTick(() => socket.emit('error', new Error('connection refused')));

    return socket;
  },
}));
vi.mock('./machine-lock.mjs', { spy: true });

const SLOT_1_API_URL = 'http://localhost:3001';
const SLOT_2_API_URL = 'http://localhost:3101';
const SLOT_2_PORTS = {
  E2E_WEB_PORT: '3100',
  E2E_API_PORT: '3101',
  E2E_HEALTH_AND_FOOD_PORT: '3102',
  E2E_POSTGRES_PORT: '5533',
  E2E_BROWSER_PORT: '3300',
};

const releaseLock = vi.fn();
let output = '';

const formatManifest = (apiUrl) =>
  JSON.stringify({ rewrites: [{ destination: `${apiUrl}/api/:path*` }] });

const stubWebBuildFor = (apiUrl) => {
  vi.mocked(readFileSync).mockReturnValue(formatManifest(apiUrl));
};

const stubWebBuildByApp = (apiUrlByApp) => {
  vi.mocked(readFileSync).mockImplementation((path) => {
    const [, apiUrl] = Object.entries(apiUrlByApp).find(([appName]) => path.includes(appName));

    return formatManifest(apiUrl);
  });
};

const listSpawnedCommandList = () =>
  vi.mocked(spawn).mock.calls.map(([command, argumentList, { env }]) => ({
    line: [command, ...argumentList].join(' '),
    env,
  }));

beforeEach(() => {
  output = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    output += text;

    return true;
  });
  vi.mocked(spawnSync).mockReturnValue({ status: 0, stdout: '' });
  vi.mocked(spawn).mockImplementation(() => {
    const child = Object.assign(new EventEmitter(), { kill: vi.fn() });

    process.nextTick(() => child.emit('exit', 0));

    return child;
  });
  vi.mocked(acquireLock).mockResolvedValue({ release: releaseLock });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('a run of the e2e suite in port slot 2 (#312)', () => {
  beforeEach(() => {
    vi.stubEnv('SUPERTOOL_PORT_SLOT', '2');
  });

  it('stops with one line, before the lock and the stack, on a build of slot 1', async () => {
    stubWebBuildFor(SLOT_1_API_URL);

    await expect(runE2eSuite([])).resolves.toBe(1);

    expect(output).toBe(
      'e2e: money-tracker is not built for the API of port slot 2 (http://localhost:3101). By hand: SUPERTOOL_PORT_SLOT=2 pnpm --filter @supertool/e2e test:e2e --build\n',
    );
    expect(acquireLock).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
  });

  it('stops when only the second app has a build of slot 1', async () => {
    stubWebBuildByApp({ 'money-tracker': SLOT_2_API_URL, 'health-and-food': SLOT_1_API_URL });

    await expect(runE2eSuite([])).resolves.toBe(1);

    expect(output).toContain('health-and-food is not built for the API of port slot 2');
    expect(spawn).not.toHaveBeenCalled();
  });

  it('gives the lock, the containers and Playwright the names and ports of the slot', async () => {
    stubWebBuildFor(SLOT_2_API_URL);

    await expect(runE2eSuite(['src/specs/auth.spec.ts'])).resolves.toBe(0);

    const [start, playwright, remove] = listSpawnedCommandList();

    expect(acquireLock).toHaveBeenCalledWith(expect.objectContaining({ name: 'devserver-2' }));
    expect(start.line).toBe(
      'docker compose -p supertool-e2e-2 -f docker-compose.yml up --detach --wait',
    );
    expect(start.env).toMatchObject(SLOT_2_PORTS);
    expect(playwright.line).toBe('pnpm exec playwright test src/specs/auth.spec.ts');
    expect(playwright.env).toMatchObject(SLOT_2_PORTS);
    expect(remove.line).toContain('-p supertool-e2e-2 -f docker-compose.yml down --volumes');
    expect(releaseLock).toHaveBeenCalledOnce();
  });

  it('builds the web app for the API of the slot', async () => {
    stubWebBuildFor(SLOT_2_API_URL);
    vi.stubEnv('API_URL', SLOT_1_API_URL);

    await expect(runE2eSuite(['--build'])).resolves.toBe(0);

    const [build] = listSpawnedCommandList();

    expect(build.line).toContain('turbo run build');
    expect(build.env.API_URL).toBe(SLOT_2_API_URL);
  });
});

describe('the readers of the ports (#312)', () => {
  it.each(['environment.ts', 'docker-compose.yml'])(
    '%s knows only names the runner sets',
    async (name) => {
      const { readFileSync: readRealFile } = await vi.importActual('node:fs');
      const pathMap = {
        'environment.ts': 'apps/e2e/src/constants/environment.ts',
        'docker-compose.yml': 'apps/e2e/docker-compose.yml',
      };
      const text = readRealFile(new URL(`../../${pathMap[name]}`, import.meta.url), 'utf8');
      const readNameList = text.match(/E2E_\w+_PORT/gu);

      expect(readNameList).not.toBeNull();
      expect(Object.keys(SLOT_2_PORTS)).toEqual(expect.arrayContaining(readNameList));
    },
  );
});

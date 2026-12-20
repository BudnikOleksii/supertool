import { spawn, spawnSync } from 'node:child_process';
import { connect } from 'node:net';
import { join } from 'node:path';
import { argv, env, exit, stderr } from 'node:process';
import { setTimeout as sleepFor } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  acquireLock,
  DEFAULT_LOCK_TIMEOUT_MS,
  DEVSERVER_LOCK_NAME,
  getSharedLockDir,
  LockTimeoutError,
} from './machine-lock.mjs';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const E2E_DIR = join(REPO_ROOT, 'apps', 'e2e');
const COMPOSE_ARGUMENT_LIST = ['compose', '-f', 'docker-compose.yml'];
const APP_PORT_LIST = [3000, 3001];
const STACK_PORT_LIST = [5433, 3200];
const LOOPBACK_HOST_LIST = ['127.0.0.1', '::1'];
const PORT_PROBE_TIMEOUT_MS = 400;
const PORT_POLL_MS = 5000;
const SIGINT_FORWARD_DELAY_MS = 5000;
const MS_PER_SECOND = 1000;
const INTERRUPTED_EXIT_CODE = 130;
const FAILURE_EXIT_CODE = 1;
const MANUAL_COMMAND = 'pnpm test:e2e';

export const FLAG = { KEEP_STACK: '--keep-stack', BUILD: '--build' };
export const ENV_NAME = {
  LOCK_TIMEOUT_SECONDS: 'SUPERTOOL_LOCK_TIMEOUT_SECONDS',
  PORT_WAIT_SECONDS: 'SUPERTOOL_E2E_PORT_WAIT_SECONDS',
};

export const BUILD_ENVIRONMENT_DEFAULTS = {
  DATABASE_URL: 'postgres://supertool:supertool@localhost:5432/supertool',
  BETTER_AUTH_SECRET: 'e2e-build-placeholder-not-a-real-secret',
  BETTER_AUTH_URL: 'http://localhost:3000',
  AUTH_TRUSTED_ORIGINS: 'http://localhost:3000',
  SEED_OPERATOR_EMAIL: 'operator@supertool.local',
  SEED_OPERATOR_PASSWORD: 'e2e-build-placeholder-operator-password',
  SEED_OPERATOR_NAME: 'Operator',
};

export const parseRunArgumentList = (argumentList) => ({
  keepStack: argumentList.includes(FLAG.KEEP_STACK),
  build: argumentList.includes(FLAG.BUILD),
  playwrightArgumentList: argumentList.filter(
    (argument) => argument !== FLAG.KEEP_STACK && argument !== FLAG.BUILD,
  ),
});

export const parseSeconds = (value, fallbackMs) => {
  const seconds = Number(value);

  if (value === undefined || value === '' || !Number.isFinite(seconds) || seconds < 0) {
    return fallbackMs;
  }

  return seconds * MS_PER_SECOND;
};

export const prepareBuildEnvironment = (currentEnvironment) => ({
  ...BUILD_ENVIRONMENT_DEFAULTS,
  ...Object.fromEntries(
    Object.entries(currentEnvironment).filter(([, value]) => value !== undefined && value !== ''),
  ),
});

export const formatFailure = (reason) => `e2e: ${reason}. By hand: ${MANUAL_COMMAND}`;

export const formatBusyPortReason = (portList) => {
  const [firstPort] = portList;
  const subject =
    portList.length === 1 ? `port ${firstPort} is` : `ports ${portList.join(', ')} are`;

  return `${subject} in use by another process (see: lsof -nP -iTCP:${firstPort} -sTCP:LISTEN); stop it first`;
};

const checkAcceptsConnection = ({ host, port }) =>
  new Promise((resolve) => {
    const socket = connect({ host, port });
    const settle = (accepted) => {
      socket.destroy();
      resolve(accepted);
    };
    socket.setTimeout(PORT_PROBE_TIMEOUT_MS, () => settle(false));
    socket.once('connect', () => settle(true));
    socket.once('error', () => settle(false));
  });

const checkIsPortBusy = async (port) => {
  const acceptedList = await Promise.all(
    LOOPBACK_HOST_LIST.map((host) => checkAcceptsConnection({ host, port })),
  );

  return acceptedList.includes(true);
};

const getBusyPortList = async (portList) => {
  const busyList = await Promise.all(portList.map(checkIsPortBusy));

  return portList.filter((_port, index) => busyList[index]);
};

const run = { child: undefined, signal: undefined, holdsMachine: false };

const log = (message) => stderr.write(`${message}\n`);

const runChild = ({ command, argumentList, cwd, environment = env, detached = false }) =>
  new Promise((resolve) => {
    const child = spawn(command, argumentList, {
      cwd,
      env: environment,
      stdio: 'inherit',
      detached,
    });

    if (!detached) {
      run.child = child;
    }

    child.once('error', () => resolve(FAILURE_EXIT_CODE));
    child.once('exit', (code) => {
      if (run.child === child) {
        run.child = undefined;
      }

      resolve(code ?? INTERRUPTED_EXIT_CODE);
    });
  });

const handleSignal = (signal) => {
  if (run.signal !== undefined) {
    return;
  }

  run.signal = signal;

  if (!run.holdsMachine) {
    exit(INTERRUPTED_EXIT_CODE);
  }

  if (signal === 'SIGINT') {
    setTimeout(() => run.child?.kill('SIGINT'), SIGINT_FORWARD_DELAY_MS).unref();
  } else {
    run.child?.kill(signal);
  }
};

const checkIsDockerRunning = () => spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0;

const checkIsStackUp = () => {
  const result = spawnSync('docker', [...COMPOSE_ARGUMENT_LIST, 'ps', '--all', '--quiet'], {
    cwd: E2E_DIR,
    encoding: 'utf8',
  });

  return result.status === 0 && result.stdout.trim() !== '';
};

const waitForFreePorts = async ({ portList, waitMs }) => {
  const deadline = Date.now() + waitMs;
  let busyPortList = await getBusyPortList(portList);

  while (busyPortList.length > 0 && Date.now() < deadline && run.signal === undefined) {
    log(`e2e: ${formatBusyPortReason(busyPortList)}; waiting`);
    await sleepFor(PORT_POLL_MS);
    busyPortList = await getBusyPortList(portList);
  }

  return busyPortList;
};

const buildAppsUnderTest = () =>
  runChild({
    command: 'pnpm',
    argumentList: ['exec', 'turbo', 'run', 'build', '--filter=@supertool/e2e^...'],
    cwd: REPO_ROOT,
    environment: prepareBuildEnvironment(env),
  });

const startStack = () =>
  runChild({
    command: 'docker',
    argumentList: [...COMPOSE_ARGUMENT_LIST, 'up', '--detach', '--wait'],
    cwd: E2E_DIR,
  });

const removeStack = () =>
  runChild({
    command: 'docker',
    argumentList: [...COMPOSE_ARGUMENT_LIST, 'down', '--volumes', '--remove-orphans'],
    cwd: E2E_DIR,
    detached: true,
  });

const runPlaywright = (playwrightArgumentList) =>
  runChild({
    command: 'pnpm',
    argumentList: ['exec', 'playwright', 'test', ...playwrightArgumentList],
    cwd: E2E_DIR,
  });

const runOnStack = async ({ keepStack, playwrightArgumentList }) => {
  const stackWasUp = checkIsStackUp();
  const portList = stackWasUp ? APP_PORT_LIST : [...APP_PORT_LIST, ...STACK_PORT_LIST];
  const busyPortList = await waitForFreePorts({
    portList,
    waitMs: parseSeconds(env[ENV_NAME.PORT_WAIT_SECONDS], 0),
  });

  if (run.signal !== undefined) {
    return INTERRUPTED_EXIT_CODE;
  }

  if (busyPortList.length > 0) {
    log(formatFailure(formatBusyPortReason(busyPortList)));

    return FAILURE_EXIT_CODE;
  }

  try {
    if ((await startStack()) !== 0) {
      log(formatFailure('the e2e Docker stack did not start'));

      return FAILURE_EXIT_CODE;
    }

    if (run.signal !== undefined) {
      return INTERRUPTED_EXIT_CODE;
    }

    return await runPlaywright(playwrightArgumentList);
  } finally {
    if (keepStack) {
      log(
        'e2e: stack kept (--keep-stack); remove it with: pnpm --filter @supertool/e2e stack:down',
      );
    } else {
      await removeStack();
      log('e2e: stack removed (containers, network, volumes)');
    }
  }
};

export const runE2eSuite = async (argumentList) => {
  const { keepStack, build, playwrightArgumentList } = parseRunArgumentList(argumentList);
  const signalList = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  signalList.forEach((signal) => process.on(signal, handleSignal));

  try {
    if (!checkIsDockerRunning()) {
      log(formatFailure('Docker is not running; start Docker Desktop first'));

      return FAILURE_EXIT_CODE;
    }

    if (build && (await buildAppsUnderTest()) !== 0) {
      log(formatFailure('building the API and the web app failed'));

      return FAILURE_EXIT_CODE;
    }

    const lock = await acquireLock({
      lockDir: getSharedLockDir(REPO_ROOT),
      name: DEVSERVER_LOCK_NAME,
      purpose: 'e2e suite',
      timeoutMs: parseSeconds(env[ENV_NAME.LOCK_TIMEOUT_SECONDS], DEFAULT_LOCK_TIMEOUT_MS),
      onWait: (owner) =>
        log(
          `e2e: another run holds the machine (pid ${owner.pid}, ${owner.purpose}, ${owner.cwd}); waiting`,
        ),
    });
    run.holdsMachine = true;

    try {
      const exitCode = await runOnStack({ keepStack, playwrightArgumentList });

      return run.signal === undefined ? exitCode : INTERRUPTED_EXIT_CODE;
    } finally {
      lock.release();
      run.holdsMachine = false;
    }
  } catch (error) {
    if (error instanceof LockTimeoutError) {
      log(formatFailure(`${error.message}; wait for that run to finish`));

      return FAILURE_EXIT_CODE;
    }

    throw error;
  } finally {
    signalList.forEach((signal) => process.off(signal, handleSignal));
  }
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(await runE2eSuite(argv.slice(2)));
}

import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import process, { argv, env, exit, stderr } from 'node:process';
import { setTimeout } from 'node:timers';
import { setTimeout as sleepFor } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

import { EMPTY_LENGTH, EXIT_CODE } from './changed-areas.mjs';
import {
  acquireLock,
  DEFAULT_LOCK_TIMEOUT_MS,
  DEVSERVER_LOCK_NAME,
  getSharedLockDir,
  LockTimeoutError,
  MS_PER_SECOND,
} from './machine-lock.mjs';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const E2E_DIR = join(REPO_ROOT, 'apps', 'e2e');
const WEB_APP_NAME_LIST = ['money-tracker', 'health-and-food'];
const FIRST_SLOT = '1';
const SLOT_NAME_LIST = [FIRST_SLOT, '2'];
const SLOT_PORT_STEP = 100;
const WEB_PORT = 3000;
const API_PORT = 3001;
const HEALTH_AND_FOOD_PORT = 3002;
const STACK_POSTGRES_PORT = 5433;
const STACK_PLAYWRIGHT_SERVER_PORT = 3200;
const COMPOSE_PROJECT_NAME = 'supertool-e2e';
const LOOPBACK_HOST_LIST = ['127.0.0.1', '::1'];
const PORT_PROBE_TIMEOUT_MS = 400;
const PORT_POLL_MS = 5000;
const SIGINT_FORWARD_DELAY_MS = 5000;
const MIN_SECONDS = 0;
const NO_PORT_WAIT_MS = 0;
const SINGLE_PORT_COUNT = 1;
const INTERRUPTED_EXIT_CODE = 130;
const MANUAL_COMMAND = 'pnpm test:e2e';

export const FLAG = { KEEP_STACK: '--keep-stack', BUILD: '--build' };
export const ENV_NAME = {
  LOCK_TIMEOUT_SECONDS: 'SUPERTOOL_LOCK_TIMEOUT_SECONDS',
  PORT_WAIT_SECONDS: 'SUPERTOOL_E2E_PORT_WAIT_SECONDS',
  PORT_SLOT: 'SUPERTOOL_PORT_SLOT',
};

export const BUILD_ENVIRONMENT_DEFAULTS = {
  DATABASE_URL: 'postgres://supertool:supertool@localhost:5432/supertool',
  BETTER_AUTH_SECRET: 'e2e-build-placeholder-not-a-real-secret',
  BETTER_AUTH_URL: 'http://localhost:3000',
  AUTH_TRUSTED_ORIGINS: 'http://localhost:3000,http://localhost:3002',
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

  if (value === undefined || value === '' || !Number.isFinite(seconds) || seconds < MIN_SECONDS) {
    return fallbackMs;
  }

  return seconds * MS_PER_SECOND;
};

// A slot is a set of ports with its own containers and lock, for a second checkout at the same time.
const buildPortSlot = (name) => {
  const offset = (Number(name) - Number(FIRST_SLOT)) * SLOT_PORT_STEP;
  const suffix = name === FIRST_SLOT ? '' : `-${name}`;
  const web = WEB_PORT + offset;
  const api = API_PORT + offset;
  const healthAndFood = HEALTH_AND_FOOD_PORT + offset;
  const postgres = STACK_POSTGRES_PORT + offset;
  const browser = STACK_PLAYWRIGHT_SERVER_PORT + offset;

  return {
    name,
    lockName: `${DEVSERVER_LOCK_NAME}${suffix}`,
    projectName: `${COMPOSE_PROJECT_NAME}${suffix}`,
    apiUrl: `http://localhost:${api}`,
    appPortList: [web, api, healthAndFood],
    stackPortList: [postgres, browser],
    portEnvironment: {
      E2E_WEB_PORT: String(web),
      E2E_API_PORT: String(api),
      E2E_HEALTH_AND_FOOD_PORT: String(healthAndFood),
      E2E_POSTGRES_PORT: String(postgres),
      E2E_BROWSER_PORT: String(browser),
    },
  };
};

export const getPortSlot = (value) => {
  const name = value === undefined || value === '' ? FIRST_SLOT : value;

  return SLOT_NAME_LIST.includes(name) ? buildPortSlot(name) : undefined;
};

export const formatUnknownSlotReason = (value) =>
  `${ENV_NAME.PORT_SLOT}="${value}" is not a port slot; use ${SLOT_NAME_LIST.join(' or ')}`;

// Next.js writes the address of the API into the build, so a build of another slot calls its API.
export const getForeignBuildReason = ({ appName, manifest, slot }) =>
  manifest?.includes(`"${slot.apiUrl}/api/`)
    ? undefined
    : `${appName} is not built for the API of port slot ${slot.name} (${slot.apiUrl})`;

export const prepareBuildEnvironment = (currentEnvironment) => ({
  ...BUILD_ENVIRONMENT_DEFAULTS,
  ...Object.fromEntries(
    Object.entries(currentEnvironment).filter(([, value]) => value !== undefined && value !== ''),
  ),
});

export const formatFailure = (reason, manualCommand = MANUAL_COMMAND) =>
  `e2e: ${reason}. By hand: ${manualCommand}`;

// The root command builds without the address of the slot, so it cannot repair a foreign build.
const formatForeignBuildCommand = (slot) =>
  `${ENV_NAME.PORT_SLOT}=${slot.name} pnpm --filter @supertool/e2e test:e2e ${FLAG.BUILD}`;

export const formatBusyPortReason = (portList) => {
  const [firstPort] = portList;
  const subject =
    portList.length === SINGLE_PORT_COUNT
      ? `port ${firstPort} is`
      : `ports ${portList.join(', ')} are`;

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

    child.once('error', () => resolve(EXIT_CODE.FAILURE));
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

const checkIsDockerRunning = () =>
  spawnSync('docker', ['info'], { stdio: 'ignore' }).status === EXIT_CODE.OK;

const buildComposeArgumentList = (slot) => [
  'compose',
  '-p',
  slot.projectName,
  '-f',
  'docker-compose.yml',
];

const checkIsStackUp = (slot) => {
  const result = spawnSync(
    'docker',
    [...buildComposeArgumentList(slot), 'ps', '--all', '--quiet'],
    {
      cwd: E2E_DIR,
      encoding: 'utf8',
    },
  );

  return result.status === EXIT_CODE.OK && result.stdout.trim() !== '';
};

const waitForFreePorts = async ({ portList, waitMs }) => {
  const deadline = Date.now() + waitMs;
  let busyPortList = await getBusyPortList(portList);

  while (busyPortList.length > EMPTY_LENGTH && Date.now() < deadline && run.signal === undefined) {
    log(`e2e: ${formatBusyPortReason(busyPortList)}; waiting`);
    await sleepFor(PORT_POLL_MS);
    busyPortList = await getBusyPortList(portList);
  }

  return busyPortList;
};

const buildAppsUnderTest = (slot) =>
  runChild({
    command: 'pnpm',
    argumentList: ['exec', 'turbo', 'run', 'build', '--filter=@supertool/e2e^...'],
    cwd: REPO_ROOT,
    environment: { ...prepareBuildEnvironment(env), API_URL: slot.apiUrl },
  });

const startStack = (slot) =>
  runChild({
    command: 'docker',
    argumentList: [...buildComposeArgumentList(slot), 'up', '--detach', '--wait'],
    cwd: E2E_DIR,
    environment: { ...env, ...slot.portEnvironment },
  });

const removeStack = (slot) =>
  runChild({
    command: 'docker',
    argumentList: [...buildComposeArgumentList(slot), 'down', '--volumes', '--remove-orphans'],
    cwd: E2E_DIR,
    detached: true,
  });

const runPlaywright = ({ slot, playwrightArgumentList }) =>
  runChild({
    command: 'pnpm',
    argumentList: ['exec', 'playwright', 'test', ...playwrightArgumentList],
    cwd: E2E_DIR,
    environment: { ...env, ...slot.portEnvironment },
  });

const startStackAndRunPlaywright = async ({ slot, playwrightArgumentList }) => {
  if ((await startStack(slot)) !== EXIT_CODE.OK) {
    log(formatFailure('the e2e Docker stack did not start'));

    return EXIT_CODE.FAILURE;
  }

  if (run.signal !== undefined) {
    return INTERRUPTED_EXIT_CODE;
  }

  return runPlaywright({ slot, playwrightArgumentList });
};

const keepOrRemoveStack = async ({ slot, keepStack }) => {
  if (keepStack) {
    log(
      `e2e: stack kept (--keep-stack); remove it with: docker compose -p ${slot.projectName} down --volumes`,
    );
  } else {
    await removeStack(slot);
    log('e2e: stack removed (containers, network, volumes)');
  }
};

const runOnStack = async ({ slot, keepStack, playwrightArgumentList }) => {
  const portList = checkIsStackUp(slot)
    ? slot.appPortList
    : [...slot.appPortList, ...slot.stackPortList];
  const busyPortList = await waitForFreePorts({
    portList,
    waitMs: parseSeconds(env[ENV_NAME.PORT_WAIT_SECONDS], NO_PORT_WAIT_MS),
  });

  if (run.signal !== undefined) {
    return INTERRUPTED_EXIT_CODE;
  }

  if (busyPortList.length > EMPTY_LENGTH) {
    log(formatFailure(formatBusyPortReason(busyPortList)));

    return EXIT_CODE.FAILURE;
  }

  try {
    return await startStackAndRunPlaywright({ slot, playwrightArgumentList });
  } finally {
    await keepOrRemoveStack({ slot, keepStack });
  }
};

const acquireMachineLock = (slot) =>
  acquireLock({
    lockDir: getSharedLockDir(REPO_ROOT),
    name: slot.lockName,
    purpose: 'e2e suite',
    timeoutMs: parseSeconds(env[ENV_NAME.LOCK_TIMEOUT_SECONDS], DEFAULT_LOCK_TIMEOUT_MS),
    onWait: (owner) =>
      log(
        `e2e: another run holds the machine (pid ${owner.pid}, ${owner.purpose}, ${owner.cwd}); waiting`,
      ),
  });

const runUnderMachineLock = async ({ slot, keepStack, playwrightArgumentList }) => {
  const lock = await acquireMachineLock(slot);
  run.holdsMachine = true;

  try {
    const exitCode = await runOnStack({ slot, keepStack, playwrightArgumentList });

    return run.signal === undefined ? exitCode : INTERRUPTED_EXIT_CODE;
  } finally {
    lock.release();
    run.holdsMachine = false;
  }
};

const readWebBuildManifest = (appName) => {
  try {
    return readFileSync(join(REPO_ROOT, 'apps', appName, '.next', 'routes-manifest.json'), 'utf8');
  } catch {
    return undefined;
  }
};

const prepareRun = async ({ slot, build }) => {
  if (!checkIsDockerRunning()) {
    return formatFailure('Docker is not running; start Docker Desktop first');
  }

  if (build && (await buildAppsUnderTest(slot)) !== EXIT_CODE.OK) {
    return formatFailure('building the API and the web apps failed');
  }

  const foreignBuildReason = WEB_APP_NAME_LIST.map((appName) =>
    getForeignBuildReason({ appName, manifest: readWebBuildManifest(appName), slot }),
  ).find((reason) => reason !== undefined);

  return foreignBuildReason === undefined
    ? undefined
    : formatFailure(foreignBuildReason, formatForeignBuildCommand(slot));
};

const runSuiteSteps = async ({ keepStack, build, playwrightArgumentList }) => {
  const slotName = env[ENV_NAME.PORT_SLOT];
  const slot = getPortSlot(slotName);
  const failure =
    slot === undefined
      ? formatFailure(formatUnknownSlotReason(slotName))
      : await prepareRun({ slot, build });

  if (failure !== undefined) {
    log(failure);

    return EXIT_CODE.FAILURE;
  }

  return runUnderMachineLock({ slot, keepStack, playwrightArgumentList });
};

export const runE2eSuite = async (argumentList) => {
  const runOptions = parseRunArgumentList(argumentList);
  const signalList = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  signalList.forEach((signal) => process.on(signal, handleSignal));

  try {
    return await runSuiteSteps(runOptions);
  } catch (error) {
    if (error instanceof LockTimeoutError) {
      log(formatFailure(`${error.message}; wait for that run to finish`));

      return EXIT_CODE.FAILURE;
    }

    throw error;
  } finally {
    signalList.forEach((signal) => process.off(signal, handleSignal));
  }
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(await runE2eSuite(scriptArgumentList));
}

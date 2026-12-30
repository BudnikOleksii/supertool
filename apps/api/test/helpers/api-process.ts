import type { ChildProcessWithoutNullStreams } from 'node:child_process';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

const HEALTH_PATH = '/api/v1/health';
const SIGN_IN_PATH = '/api/v1/auth/sign-in/email';
const TRUSTED_ORIGIN = 'http://localhost:3000';
const COMPLETE_JSON_LINE_PATTERN = /^\{.*(?=\n)/gmu;
const POLL_INTERVAL_MS = 50;
const START_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 10_000;

export const REQUEST_TIMEOUT_MS = 10_000;

export interface Operator {
  email: string;
  password: string;
}

interface StartApiProcessOptions {
  outputDirectory: string;
  nodeEnv: 'development' | 'test' | 'production';
  databaseUrl: string;
  operator: Operator;
  entryFile?: 'main.js' | 'seed.js';
}

export interface ApiProcess {
  baseUrl: string;
  checkHasExited: () => boolean;
  getOutput: () => string;
  getLogLineList: <Line>() => Line[];
  waitUntil: (
    description: string,
    timeout: number,
    checkIsDone: () => boolean | Promise<boolean>,
  ) => Promise<void>;
  waitUntilHealthy: () => Promise<void>;
  fetchHealth: () => Promise<Response>;
  signInAsOperator: () => Promise<Response>;
  waitForExitCode: () => Promise<number | null>;
  stop: () => Promise<void>;
}

interface RunningProcess {
  childProcess: ChildProcessWithoutNullStreams;
  checkHasExited: () => boolean;
  getStandardOutput: () => string;
  getErrorOutput: () => string;
}

const getFreePort = async (): Promise<number> => {
  const server = createServer();
  server.listen(0);
  await once(server, 'listening');
  const address = server.address();
  server.close();
  await once(server, 'close');
  if (address === null || typeof address === 'string') {
    throw new Error('expected a TCP address');
  }

  return address.port;
};

const spawnApi = (
  {
    outputDirectory,
    nodeEnv,
    databaseUrl,
    operator,
    entryFile = 'main.js',
  }: StartApiProcessOptions,
  baseUrl: string,
): RunningProcess => {
  let standardOutput = '';
  let errorOutput = '';
  const childProcess = spawn(process.execPath, [join(outputDirectory, entryFile)], {
    env: {
      NODE_ENV: nodeEnv,
      PORT: new URL(baseUrl).port,
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: 'api-process-spec-secret',
      BETTER_AUTH_URL: baseUrl,
      AUTH_TRUSTED_ORIGINS: TRUSTED_ORIGIN,
      SEED_OPERATOR_EMAIL: operator.email,
      SEED_OPERATOR_PASSWORD: operator.password,
    },
  });
  childProcess.stdout.setEncoding('utf8').on('data', (chunk: string) => {
    standardOutput += chunk;
  });
  childProcess.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    errorOutput += chunk;
  });

  return {
    childProcess,
    checkHasExited: () => childProcess.exitCode !== null || childProcess.signalCode !== null,
    getStandardOutput: () => standardOutput,
    getErrorOutput: () => errorOutput,
  };
};

const stopProcess = async ({ childProcess, checkHasExited }: RunningProcess): Promise<void> => {
  if (checkHasExited()) {
    return;
  }
  const exitPromise = once(childProcess, 'exit');
  const killTimer = setTimeout(() => childProcess.kill('SIGKILL'), STOP_TIMEOUT_MS);
  childProcess.kill('SIGTERM');
  await exitPromise;
  clearTimeout(killTimer);
};

const createWaitUntil =
  ({ childProcess, checkHasExited, getErrorOutput }: RunningProcess): ApiProcess['waitUntil'] =>
  async (description, timeout, checkIsDone) => {
    try {
      await vi.waitUntil(
        async () => {
          const isDone = await checkIsDone();
          if (!isDone && checkHasExited()) {
            throw new Error(`the API exited with code ${childProcess.exitCode}`);
          }
          return isDone;
        },
        { timeout, interval: POLL_INTERVAL_MS },
      );
    } catch (error) {
      throw new Error(`failed to wait for ${description}: ${String(error)}\n${getErrorOutput()}`, {
        cause: error,
      });
    }
  };

const waitForExitCode = async ({
  childProcess,
  checkHasExited,
}: RunningProcess): Promise<number | null> => {
  if (childProcess.stdout.closed && childProcess.stderr.closed && checkHasExited()) {
    return childProcess.exitCode;
  }
  await once(childProcess, 'close', { signal: AbortSignal.timeout(START_TIMEOUT_MS) });

  return childProcess.exitCode;
};

const fetchHealth = async (baseUrl: string): Promise<Response> =>
  fetch(`${baseUrl}${HEALTH_PATH}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

const checkIsHealthy = async (baseUrl: string): Promise<boolean> => {
  try {
    const response = await fetchHealth(baseUrl);
    return response.status === HTTP_STATUS_CODE.Ok;
  } catch {
    return false;
  }
};

const signIn = async (baseUrl: string, operator: Operator): Promise<Response> =>
  fetch(`${baseUrl}${SIGN_IN_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: TRUSTED_ORIGIN },
    body: JSON.stringify(operator),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

export const startApiProcess = async (options: StartApiProcessOptions): Promise<ApiProcess> => {
  const baseUrl = `http://127.0.0.1:${await getFreePort()}`;
  const runningProcess = spawnApi(options, baseUrl);
  const { checkHasExited, getStandardOutput, getErrorOutput } = runningProcess;
  const waitUntil = createWaitUntil(runningProcess);

  return {
    baseUrl,
    checkHasExited,
    getOutput: () => `${getStandardOutput()}${getErrorOutput()}`,
    getLogLineList: <Line>() =>
      (getStandardOutput().match(COMPLETE_JSON_LINE_PATTERN) ?? []).map(
        (line) => JSON.parse(line) as Line,
      ),
    waitUntil,
    waitUntilHealthy: async () =>
      waitUntil('the first healthy answer', START_TIMEOUT_MS, async () => checkIsHealthy(baseUrl)),
    fetchHealth: async () => fetchHealth(baseUrl),
    signInAsOperator: async () => signIn(baseUrl, options.operator),
    waitForExitCode: async () => waitForExitCode(runningProcess),
    stop: async () => stopProcess(runningProcess),
  };
};

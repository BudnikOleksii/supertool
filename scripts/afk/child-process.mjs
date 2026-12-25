import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { clearTimeout, setTimeout } from 'node:timers';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, EXIT_CODE } from './cli.mjs';

const runningChildSet = new Set();

const collectOutput = (stream) => {
  const chunkList = [];

  stream.on('data', (chunk) => chunkList.push(chunk));

  return () => Buffer.concat(chunkList).toString('utf8');
};

const startTimeout = (child, timeoutMs) => {
  const state = { timedOut: false };

  if (timeoutMs !== undefined) {
    state.timer = setTimeout(() => {
      state.timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMs);
  }

  return state;
};

export const runChildProcess = ({ command, argList, cwd, env, timeoutMs }) =>
  new Promise((resolve) => {
    const child = spawn(command, argList, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const getStdout = collectOutput(child.stdout);
    const getStderr = collectOutput(child.stderr);
    const timeout = startTimeout(child, timeoutMs);
    const finish = ({ exitCode = null, signal = null, stderr = getStderr() }) => {
      clearTimeout(timeout.timer);
      runningChildSet.delete(child);
      resolve({ exitCode, signal, timedOut: timeout.timedOut, stdout: getStdout(), stderr });
    };

    runningChildSet.add(child);
    child.on('error', (error) => finish({ stderr: error.message }));
    child.on('close', (exitCode, signal) => finish({ exitCode, signal }));
  });

// `false` when nothing was running.
export const stopRunningChildren = () => {
  for (const child of runningChildSet) {
    child.kill('SIGTERM');
  }

  return runningChildSet.size > EMPTY_LENGTH;
};

export const runStep = async (deps, [command, ...argList], { cwd, timeoutMs }) => {
  const result = await deps.runProcess({
    command,
    argList,
    cwd,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });

  if (result.exitCode !== EXIT_CODE.OK) {
    const reason = result.timedOut ? 'timed out' : `exited with ${result.exitCode}`;

    throw new AfkError({
      code: `${command}-failed`,
      message: `${command} ${argList.join(' ')} ${reason}: ${result.stderr.trim()}`,
    });
  }

  return result.stdout;
};

import process, { argv, stdout } from 'node:process';

import { JSON_INDENT } from '../ops/changed-areas.mjs';
import { FIRST_ARGUMENT_INDEX } from './constants.mjs';

export const EXIT_CODE = {
  OK: 0,
  FAILURE: 1,
  USAGE: 2,
  REFUSED: 3,
  PENDING: 4,
};

const FIRST_ITEM_NUMBER = 1;
const PARSE_ARGS_ERROR_PREFIX = 'ERR_PARSE_ARGS';

export class AfkError extends Error {
  constructor({ code, message, exitCode = EXIT_CODE.FAILURE, details }) {
    super(message);
    this.name = 'AfkError';
    this.code = code;
    this.exitCode = exitCode;
    this.details = details;
  }
}

export const createUsageError = (message) =>
  new AfkError({ code: 'usage', message, exitCode: EXIT_CODE.USAGE });

export const createRefusal = (code, message, details) =>
  new AfkError({ code, message, exitCode: EXIT_CODE.REFUSED, details });

export const parseItemNumber = (value, name) => {
  const number = Number(value);

  if (!Number.isInteger(number) || number < FIRST_ITEM_NUMBER) {
    throw createUsageError(`${name} must be a positive integer, got "${value}"`);
  }

  return number;
};

const normalizeError = (error) => {
  if (typeof error?.code === 'string' && error.code.startsWith(PARSE_ARGS_ERROR_PREFIX)) {
    return createUsageError(error.message);
  }

  return error;
};

const formatErrorOutput = (error) => {
  if (error instanceof AfkError) {
    return {
      ok: false,
      error: { code: error.code, message: error.message, details: error.details },
    };
  }

  return { ok: false, error: { code: 'unexpected', message: String(error?.message ?? error) } };
};

export const runMain = async (main, argList) => {
  try {
    const { output, exitCode = EXIT_CODE.OK } = await main(argList);

    return { output, exitCode };
  } catch (caughtError) {
    const error = normalizeError(caughtError);

    return {
      output: formatErrorOutput(error),
      exitCode: error instanceof AfkError ? error.exitCode : EXIT_CODE.FAILURE,
    };
  }
};

export const runCli = async (main) => {
  const { output, exitCode } = await runMain(main, argv.slice(FIRST_ARGUMENT_INDEX));

  const text = typeof output === 'string' ? output : JSON.stringify(output, null, JSON_INDENT);

  stdout.write(`${text}\n`);
  process.exitCode = exitCode;
};

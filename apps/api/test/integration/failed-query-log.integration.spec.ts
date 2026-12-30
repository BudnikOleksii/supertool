import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { REQUEST_TIMEOUT_MS } from '../helpers/api-process.js';
import { buildSessionSecretMap, createBuiltApi } from '../helpers/built-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

const TRANSACTIONS_PATH = '/api/v1/transactions';
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const SIGN_IN_PATH = '/api/v1/auth/sign-in/email';
const SIGN_UP_PATH = '/api/v1/auth/sign-up/email';
const OPERATOR = { email: 'operator@example.com', password: 'failed-query-spec-password' };
const DISTINCTIVE_AMOUNT = '98765.43';
const DISTINCTIVE_NOTE = 'distinctive note';
const DISTINCTIVE_EMAIL = 'distinctive.person@example.com';
const DISTINCTIVE_NAME = 'Distinctivename';
const DISTINCTIVE_SEARCH = 'distinctive пошук';
const REFUSAL_CODE = '22P02';
const UNDEFINED_TABLE_CODE = '42P01';
const UNHANDLED_EXCEPTION_MESSAGE = 'Unhandled exception';
const REQUEST_ERRORED_MESSAGE = 'request errored';
const SERVER_ERROR_MARKER = '# SERVER_ERROR';
const REDACTED_TEXT = '[Redacted]';
const LOG_TIMEOUT_MS = 10_000;

interface LogLine {
  msg?: string;
  context?: string;
  method?: string;
  url?: string;
  req?: { method: string; url: string };
  err?: {
    type: string;
    message: string;
    stack: string;
    query?: string;
    databaseError?: { code: string };
  };
}

interface ApiAnswer {
  status: number;
  body: string;
}

const { start, stop, getApiProcess, queryAsAdmin, runWithoutTable, signIn } =
  createBuiltApi(OPERATOR);
let sessionCookie = '';

const send = async (path: string, body?: unknown): Promise<ApiAnswer> => {
  const { baseUrl } = getApiProcess();
  const response = await fetch(`${baseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(path.startsWith('/api/v1/auth') ? { Origin: baseUrl } : { Cookie: sessionCookie }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  return { status: response.status, body: await response.text() };
};

const getErrorLineList = (path: string): LogLine[] =>
  getApiProcess()
    .getLogLineList<LogLine>()
    .filter(({ err, req }) => err !== undefined && req?.url.split('?')[0] === path);

const checkIsRequestErroredLine = ({ msg }: LogLine): boolean => msg === REQUEST_ERRORED_MESSAGE;

const waitForErrorLines = async (path: string): Promise<LogLine[]> => {
  await getApiProcess().waitUntil(`the error lines of ${path}`, LOG_TIMEOUT_MS, () =>
    getErrorLineList(path).some(checkIsRequestErroredLine),
  );

  return getErrorLineList(path);
};

const waitForServerErrorOutput = async (): Promise<string> => {
  const { waitUntil, getOutput } = getApiProcess();
  await waitUntil('the error output of the sign-in', LOG_TIMEOUT_MS, () =>
    /# SERVER_ERROR[\s\S]+relation "users" does not exist[\s\S]+\}\n/u.test(getOutput()),
  );

  return getOutput().slice(getOutput().indexOf(SERVER_ERROR_MARKER));
};

const findLine = (lineList: LogLine[], message: string): LogLine | undefined =>
  lineList.find(({ msg, context }) => msg === message || context === message);

const getLeakedNameList = (secretMap: Record<string, string>): string[] => {
  const output = getApiProcess().getOutput();

  return Object.entries(secretMap)
    .filter(([, secret]) => output.includes(secret))
    .map(([name]) => name);
};

const runWithRefusal = async <Result>(
  { table, value }: { table: string; value: string },
  run: () => Promise<Result>,
): Promise<Result> => {
  await queryAsAdmin(`
    CREATE FUNCTION refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'refused by the test: "%"', ${value}
        USING ERRCODE = '${REFUSAL_CODE}', DETAIL = 'Failing row contains ' || NEW::text;
    END $$;
    CREATE TRIGGER refuse_row BEFORE INSERT ON ${table}
    FOR EACH ROW EXECUTE FUNCTION refuse_row();`);
  try {
    return await run();
  } finally {
    await queryAsAdmin(`DROP TRIGGER refuse_row ON ${table}; DROP FUNCTION refuse_row()`);
  }
};

const createRefusedTransaction = async (): Promise<ApiAnswer> => {
  const { body } = await send(CATEGORIES_PATH);
  const [category] = JSON.parse(body) as { id: string; type: string }[];
  if (category === undefined) {
    throw new Error('the seed has no category');
  }

  return runWithRefusal({ table: 'transactions', value: 'NEW.note' }, async () =>
    send(TRANSACTIONS_PATH, {
      type: category.type,
      categoryId: category.id,
      amount: DISTINCTIVE_AMOUNT,
      currency: 'UAH',
      date: '2026-12-01',
      note: DISTINCTIVE_NOTE,
    }),
  );
};

const expectInternalError = ({ status, body }: ApiAnswer): void => {
  expect(status).toBe(HTTP_STATUS_CODE.InternalServerError);
  expect(JSON.parse(body)).toEqual({
    statusCode: HTTP_STATUS_CODE.InternalServerError,
    code: ErrorCode.InternalError,
    message: 'Internal server error',
  });
};

beforeAll(async () => {
  await start();
  sessionCookie = await signIn();
}, BOOT_TIMEOUT_MS);

afterAll(stop, BOOT_TIMEOUT_MS);

describe('the output of the built API about a failed query of a request', () => {
  it('names the error, the query and the request, and no value of the transaction', async () => {
    const answer = await createRefusedTransaction();

    expectInternalError(answer);
    const lineList = await waitForErrorLines(TRANSACTIONS_PATH);
    expect(getLeakedNameList({ amount: DISTINCTIVE_AMOUNT, note: DISTINCTIVE_NOTE })).toEqual([]);
    const line = findLine(lineList, UNHANDLED_EXCEPTION_MESSAGE);
    expect(line).toMatchObject({
      method: 'POST',
      url: TRANSACTIONS_PATH,
      err: {
        type: 'DrizzleQueryError',
        query: expect.stringContaining('insert into "transactions"'),
        databaseError: { code: REFUSAL_CODE, severity: 'ERROR' },
      },
    });
    expect(line?.err?.message).toContain(`params: ${REDACTED_TEXT}`);
    expect(line?.err?.message).toContain(`refused by the test: ${REDACTED_TEXT}`);
    expect(line?.err?.stack).toMatch(/\n\s+at .+\.js:\d+:\d+/u);
  });

  it('holds the text of a failed search neither encoded nor decoded', async () => {
    const encodedSearch = encodeURIComponent(DISTINCTIVE_SEARCH);

    const answer = await runWithoutTable('transactions', async () =>
      send(`${TRANSACTIONS_PATH}?search=${encodedSearch}&page=1`),
    );

    expectInternalError(answer);
    const loggedUrl = `${TRANSACTIONS_PATH}?search=${REDACTED_TEXT}&page=1`;
    await getApiProcess().waitUntil('the lines of the failed search', LOG_TIMEOUT_MS, () =>
      getErrorLineList(TRANSACTIONS_PATH).some(
        (line) =>
          checkIsRequestErroredLine(line) &&
          line.err?.databaseError?.code !== REFUSAL_CODE &&
          line.req?.url !== TRANSACTIONS_PATH,
      ),
    );
    expect(getLeakedNameList({ encodedSearch, decodedSearch: DISTINCTIVE_SEARCH })).toEqual([]);
    const lineList = getErrorLineList(TRANSACTIONS_PATH).filter(
      ({ req }) => req?.url === loggedUrl,
    );
    expect(findLine(lineList, UNHANDLED_EXCEPTION_MESSAGE)?.url).toBe(loggedUrl);
    expect(findLine(lineList, REQUEST_ERRORED_MESSAGE)).toBeDefined();
  });
});

describe('the output of the built API about a failed query of the authentication', () => {
  it('names the request and holds no session token when the session cannot be read', async () => {
    const encodedSearch = encodeURIComponent(DISTINCTIVE_SEARCH);

    const answer = await runWithoutTable('sessions', async () =>
      send(`${CATEGORIES_PATH}?search=${encodedSearch}`),
    );

    expectInternalError(answer);
    const lineList = await waitForErrorLines(CATEGORIES_PATH);
    const secretMap = { ...buildSessionSecretMap(sessionCookie), encodedSearch };
    expect(getLeakedNameList({ ...secretMap, decodedSearch: DISTINCTIVE_SEARCH })).toEqual([]);
    const authLine = findLine(lineList, 'INTERNAL_SERVER_ERROR');
    expect(authLine).toMatchObject({
      req: { method: 'GET', url: CATEGORIES_PATH },
      err: { databaseError: { code: UNDEFINED_TABLE_CODE } },
    });
    expect(findLine(lineList, UNHANDLED_EXCEPTION_MESSAGE)).toMatchObject({
      method: 'GET',
      url: `${CATEGORIES_PATH}?search=${REDACTED_TEXT}`,
      err: { databaseError: { code: UNDEFINED_TABLE_CODE } },
    });
  });

  it('names the request and holds no email when a sign-in fails', async () => {
    const answer = await runWithoutTable('users', async () =>
      send(SIGN_IN_PATH, { email: DISTINCTIVE_EMAIL, password: OPERATOR.password }),
    );

    expect(answer).toEqual({ status: HTTP_STATUS_CODE.InternalServerError, body: '' });
    const errorOutput = await waitForServerErrorOutput();
    expect(getLeakedNameList({ email: DISTINCTIVE_EMAIL })).toEqual([]);
    const [authLine, ...otherLineList] = getErrorLineList(SIGN_IN_PATH);
    expect(otherLineList).toEqual([]);
    expect(authLine).toMatchObject({
      req: { method: 'POST' },
      err: {
        type: 'DrizzleQueryError',
        message: expect.stringContaining('relation "users" does not exist'),
        stack: expect.stringMatching(/\n\s+at .+\.m?js:\d+:\d+/u),
        query: expect.stringContaining('from "users"'),
        databaseError: { code: UNDEFINED_TABLE_CODE },
      },
    });
    expect(errorOutput).toContain(`method: 'POST'`);
    expect(errorOutput).toContain(`path: '${SIGN_IN_PATH}'`);
    expect(errorOutput).toContain(UNDEFINED_TABLE_CODE);
  });

  it('names the request and holds neither the name nor the email of a failed sign-up', async () => {
    const answer = await runWithRefusal({ table: 'users', value: 'NEW.email' }, async () =>
      send(SIGN_UP_PATH, {
        email: DISTINCTIVE_EMAIL,
        password: OPERATOR.password,
        name: DISTINCTIVE_NAME,
        firstName: DISTINCTIVE_NAME,
      }),
    );

    expect(answer.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(JSON.parse(answer.body)).toMatchObject({ code: 'FAILED_TO_CREATE_USER' });
    const { waitUntil, getOutput } = getApiProcess();
    await waitUntil('the line of the failed sign-up', LOG_TIMEOUT_MS, () =>
      /Failed to create user[\s\S]*\n/u.test(getOutput()),
    );
    expect(getLeakedNameList({ email: DISTINCTIVE_EMAIL, name: DISTINCTIVE_NAME })).toEqual([]);
    const lineList = getErrorLineList(SIGN_UP_PATH);
    expect(lineList).not.toEqual([]);
    lineList.forEach((line) => {
      expect(line).toMatchObject({
        msg: 'Failed to create user',
        req: { method: 'POST', url: SIGN_UP_PATH },
        err: { databaseError: { code: REFUSAL_CODE } },
      });
    });
  });
});

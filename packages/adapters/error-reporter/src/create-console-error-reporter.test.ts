import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createConsoleErrorReporter } from './create-console-error-reporter';

describe('createConsoleErrorReporter', () => {
  const consoleError = vi.spyOn(globalThis.console, 'error');

  beforeEach(() => {
    consoleError.mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleError.mockReset();
  });

  it('prints the error object itself, so that its stack and cause are kept', () => {
    const error = new Error('request failed', { cause: new Error('socket closed') });

    createConsoleErrorReporter().report(error);

    const [reportedError] = consoleError.mock.lastCall ?? [];

    expect(consoleError).toHaveBeenCalledOnce();
    expect(reportedError).toBe(error);
  });

  it('prints the context in the same call', () => {
    const error = new Error('request failed');

    createConsoleErrorReporter().report(error, { action: 'create-transaction' });

    expect(consoleError.mock.calls).toEqual([[error, { action: 'create-transaction' }]]);
  });

  it.each(['a string', undefined, null])('accepts %j, which is not an Error', (error) => {
    createConsoleErrorReporter().report(error);

    expect(consoleError.mock.calls).toEqual([[error]]);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createClientPorts } from './create-client-ports';

describe('createClientPorts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds an auth gateway that reports to the console', async () => {
    const networkError = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(networkError));
    const consoleError = vi.spyOn(globalThis.console, 'error').mockReturnValue(undefined);

    await createClientPorts().auth.signOut();

    expect(consoleError.mock.calls).toEqual([
      [networkError, { scope: 'auth', operation: 'sign-out' }],
    ]);
    consoleError.mockRestore();
  });

  it('builds an error reporter that prints to the console', () => {
    const error = new Error('malformed date');
    const consoleError = vi.spyOn(globalThis.console, 'error').mockReturnValue(undefined);

    createClientPorts().errorReporter.report(error, { scope: 'render' });

    expect(consoleError.mock.calls).toEqual([[error, { scope: 'render' }]]);
    consoleError.mockRestore();
  });
});

import { describe, expect, it, vi } from 'vitest';

import { withCache } from './with-cache';

describe('withCache', () => {
  it('calls the function once per distinct arguments', async () => {
    const load = vi.fn(async (locale: string) => `messages-${locale}`);
    const cachedLoad = withCache(load);

    await expect(
      Promise.all([cachedLoad('en'), cachedLoad('en'), cachedLoad('uk')]),
    ).resolves.toEqual(['messages-en', 'messages-en', 'messages-uk']);
    expect(load.mock.calls).toEqual([['en'], ['uk']]);
  });

  it('forgets a rejected call, so the next one tries again', async () => {
    const load = vi.fn<() => Promise<string>>();
    load.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('messages');
    const cachedLoad = withCache(load);

    await expect(cachedLoad()).rejects.toThrow('offline');
    await expect(cachedLoad()).resolves.toBe('messages');
  });
});

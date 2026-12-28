import { describe, expect, it } from 'vitest';

import { prepareDeferred } from './prepare-deferred';

const PENDING = 'pending';

describe('prepareDeferred', () => {
  it('stays pending until it is resolved, and then holds the given value', async () => {
    const request = prepareDeferred<string>();

    expect(await Promise.race([request.promise, Promise.resolve(PENDING)])).toBe(PENDING);

    request.resolve('answer');

    expect(await Promise.race([request.promise, Promise.resolve(PENDING)])).toBe('answer');
  });
});

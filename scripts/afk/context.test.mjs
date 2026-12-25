import { afterEach, describe, expect, it, vi } from 'vitest';

import { createContext, PINNED_ITEM_ENV_NAME } from './context.mjs';

// The tests do not read the config of this repository (spec §5): only the environment counts here.
vi.mock('./config.mjs', async (importOriginal) => ({
  ...(await importOriginal()),
  loadConfig: () => ({ project: { envExamplePaths: ['a/.env.example'] } }),
}));
vi.mock('./redact.mjs', () => ({
  readEnvNameList: ({ project }) => project.envExamplePaths.map((path) => `names of ${path}`),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('createContext: redaction (T-135)', () => {
  it('takes the names from the files of the config', () => {
    expect(createContext().redaction.envNameList).toEqual(['names of a/.env.example']);
  });
});

describe('createContext: the item of the tick (T-131)', () => {
  it('reads it from the variable that the runner sets', () => {
    vi.stubEnv('AFK_ITEM', '42');

    expect(PINNED_ITEM_ENV_NAME).toBe('AFK_ITEM');
    expect(createContext().pinnedItem).toBe('42');
  });

  it('has none outside a tick', () => {
    vi.stubEnv('AFK_ITEM', undefined);

    expect(createContext().pinnedItem).toBeUndefined();
  });
});

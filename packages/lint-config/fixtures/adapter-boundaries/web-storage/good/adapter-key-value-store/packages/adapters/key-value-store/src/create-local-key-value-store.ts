import { createKeyValueStore } from './create-key-value-store';

export const createLocalKeyValueStore = (reportError: (error: unknown) => void) =>
  createKeyValueStore({ getStorage: () => globalThis.localStorage, reportError });

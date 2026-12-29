import { createKeyValueStore } from './create-key-value-store';

export const createSessionKeyValueStore = (reportError: (error: unknown) => void) =>
  createKeyValueStore({ getStorage: () => globalThis.sessionStorage, reportError });

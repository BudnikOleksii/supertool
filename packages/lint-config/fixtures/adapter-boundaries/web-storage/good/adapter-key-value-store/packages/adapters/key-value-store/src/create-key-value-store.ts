interface KeyValueStoreDeps {
  kind: 'local' | 'session';
  errorReporter: { report: (error: unknown) => void };
}

const GET_STORAGE_MAP = {
  local: () => globalThis.localStorage,
  session: () => globalThis.sessionStorage,
};

export const createKeyValueStore = ({ kind, errorReporter }: KeyValueStoreDeps) => {
  const runSafely = <Result>(run: (storage: Storage) => Result) => {
    try {
      return run(GET_STORAGE_MAP[kind]());
    } catch (error) {
      errorReporter.report(error);

      return null;
    }
  };

  return {
    get: (key: string) => runSafely((storage) => storage.getItem(key)),
    set: ({ key, value }: { key: string; value: string }) => {
      runSafely((storage) => {
        storage.setItem(key, value);
      });
    },
    remove: (key: string) => {
      runSafely((storage) => {
        storage.removeItem(key);
      });
    },
  };
};

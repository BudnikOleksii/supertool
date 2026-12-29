interface KeyValueStoreDeps {
  getStorage: () => Storage;
  reportError: (error: unknown) => void;
}

export const createKeyValueStore = ({ getStorage, reportError }: KeyValueStoreDeps) => {
  const runSafely = <Result>(run: (storage: Storage) => Result) => {
    try {
      return run(getStorage());
    } catch (error) {
      reportError(error);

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

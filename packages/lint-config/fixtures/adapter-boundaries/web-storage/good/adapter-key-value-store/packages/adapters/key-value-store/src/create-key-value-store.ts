const runSafely = <Result>(run: () => Result) => {
  try {
    return run();
  } catch {
    return null;
  }
};

export const createKeyValueStore = (storage: Storage) => ({
  get: (key: string) => runSafely(() => storage.getItem(key)),
  set: ({ key, value }: { key: string; value: string }) => {
    runSafely(() => {
      storage.setItem(key, value);
    });
  },
  remove: (key: string) => {
    runSafely(() => {
      storage.removeItem(key);
    });
  },
});

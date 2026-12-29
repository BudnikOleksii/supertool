const runSafely = <Result>(run: () => Result) => {
  try {
    return run();
  } catch {
    return null;
  }
};

export const createKeyValueStore = (getStorage: () => Storage) => ({
  get: (key: string) => runSafely(() => getStorage().getItem(key)),
  set: ({ key, value }: { key: string; value: string }) => {
    runSafely(() => {
      getStorage().setItem(key, value);
    });
  },
  remove: (key: string) => {
    runSafely(() => {
      getStorage().removeItem(key);
    });
  },
});

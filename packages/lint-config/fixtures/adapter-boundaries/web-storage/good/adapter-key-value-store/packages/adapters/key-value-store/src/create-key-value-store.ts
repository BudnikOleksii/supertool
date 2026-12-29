const { sessionStorage } = window;

export const createKeyValueStore = () => ({
  get: (key: string) => localStorage.getItem(key),
  set: ({ key, value }: { key: string; value: string }) => {
    globalThis.localStorage.setItem(key, value);
  },
  remove: (key: string) => {
    sessionStorage.removeItem(key);
  },
});

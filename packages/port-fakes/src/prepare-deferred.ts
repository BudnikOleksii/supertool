interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

const noop = (): void => undefined;

export const prepareDeferred = <T>(): Deferred<T> => {
  let resolve: Deferred<T>['resolve'] = noop;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

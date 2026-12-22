import type { Context } from 'react';

import { createContext, useContext } from 'react';

export type StrictContextTuple<TValue> = readonly [Context<TValue | null>, () => TValue];

/**
 * The one way to create a React context (T-53, `strict-context/no-direct-create-context`).
 * Returns the context and its hook. The hook throws a named error when no provider is mounted,
 * so a missing provider fails at the boundary instead of deep inside a flow.
 */
export const createStrictContext = <TValue>(name: string): StrictContextTuple<TValue> => {
  const StrictContext = createContext<TValue | null>(null);

  StrictContext.displayName = name;

  const useStrictContext = (): TValue => {
    const value = useContext(StrictContext);

    if (value === null) {
      throw new Error(`${name} is read outside its provider. Mount the provider above the reader.`);
    }

    return value;
  };

  return [StrictContext, useStrictContext];
};

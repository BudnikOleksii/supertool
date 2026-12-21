import type { Context } from 'react';

import { createContext, useContext } from 'react';

export const createStrictContext = <TValue>(name: string) => {
  const StrictContext: Context<TValue | null> = createContext<TValue | null>(null);
  const useStrictContext = () => {
    const value = useContext(StrictContext);

    if (value === null) {
      throw new Error(`${name} has no provider`);
    }

    return value;
  };

  return [StrictContext, useStrictContext] as const;
};

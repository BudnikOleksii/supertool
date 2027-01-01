import { useEffect } from 'react';

export const useRemoveSearchParam = (name: string): void => {
  useEffect(() => {
    const address = new URL(globalThis.location.href);
    address.searchParams.delete(name);
    globalThis.history.replaceState(null, '', address);
  }, [name]);
};

import { useSearchParams } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';

export const useStaleCategoryDrop = (
  staleCategoryId: string | undefined,
  onDrop: () => void,
): void => {
  const loadedQuery = useSearchParams().toString();
  const staleQuery = staleCategoryId === undefined ? undefined : loadedQuery;
  const dropCategory = useEffectEvent(onDrop);

  useEffect(() => {
    if (staleQuery !== undefined) {
      dropCategory();
    }
  }, [staleQuery]);
};

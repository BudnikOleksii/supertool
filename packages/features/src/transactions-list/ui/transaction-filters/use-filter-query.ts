import { useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic } from 'react';

import type { FilterChange } from '../../model/build-filter-query';

import { buildFilterQuery } from '../../model/build-filter-query';

type ApplyFilterChange = (change: FilterChange) => void;

export const useFilterQuery = (
  onQueryChange: (query: Record<string, string>) => void,
): ApplyFilterChange => {
  const [latestQuery, setLatestQuery] = useOptimistic(useSearchParams().toString());

  return (change) => {
    const nextQuery = buildFilterQuery(latestQuery, change);

    startTransition(() => {
      setLatestQuery(nextQuery);
      onQueryChange(Object.fromEntries(new URLSearchParams(nextQuery)));
    });
  };
};

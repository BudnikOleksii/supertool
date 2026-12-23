import { useSearchParams } from 'next/navigation';
import { useOptimistic } from 'react';

import type { DashboardFilter } from '../../model/dashboard-filter';

export const useShownFilter = (loadedFilter: Omit<DashboardFilter, 'query'>) => {
  const searchParams = useSearchParams();

  return useOptimistic<DashboardFilter>({ ...loadedFilter, query: searchParams.toString() });
};

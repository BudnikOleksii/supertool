'use client';

import type { FC, PropsWithChildren } from 'react';

import { useSearchParams } from 'next/navigation';
import { startTransition, useMemo, useOptimistic } from 'react';

import { LatestQueryContext } from './latest-query-context';
import { usePathname, useRouter } from './navigation';

const convertToHrefQuery = (query: string): Record<string, string> => {
  const params = new URLSearchParams(query);

  return Object.fromEntries(
    [...new Set(params.keys())].map((name) => [name, params.get(name) ?? '']),
  );
};

/**
 * The one owner of the query that the controls of a screen write. Each control builds its next
 * query on `latestQuery`, so a change that still loads is not lost.
 */
export const LatestQueryProvider: FC<PropsWithChildren> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [latestQuery, setLatestQuery] = useOptimistic(useSearchParams().toString());

  const value = useMemo(
    () => ({
      latestQuery,
      replaceQuery: (nextQuery: string): void => {
        startTransition(() => {
          setLatestQuery(nextQuery);
          router.replace({ pathname, query: convertToHrefQuery(nextQuery) }, { scroll: false });
        });
      },
    }),
    [latestQuery, pathname, router, setLatestQuery],
  );

  return <LatestQueryContext value={value}>{children}</LatestQueryContext>;
};

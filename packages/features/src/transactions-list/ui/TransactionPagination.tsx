'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { useLatestQuery } from '@supertool/lib/src/i18n-navigation/latest-query-context';
import { Pagination } from '@supertool/ui/src/pagination/Pagination';

interface Props {
  page: number;
  limit: number;
  total: number;
}

export const TransactionPagination: FC<Props> = ({ page, limit, total }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsList}.pagination`);
  const { latestQuery, replaceQuery } = useLatestQuery();

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(latestQuery);
    next.set(PAGE_SEARCH_PARAM, String(nextPage));
    replaceQuery(next.toString());
  };

  return (
    <Pagination
      page={page}
      limit={limit}
      total={total}
      onPageChange={handlePageChange}
      previousLabel={translate('previous')}
      nextLabel={translate('next')}
      renderInfo={(currentPage, totalPages) =>
        translate('info', { page: currentPage, total: totalPages })
      }
    />
  );
};

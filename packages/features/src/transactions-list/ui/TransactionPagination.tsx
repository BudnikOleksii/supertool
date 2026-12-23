'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Pagination } from '@supertool/ui/src/pagination/Pagination';

interface Props {
  page: number;
  limit: number;
  total: number;
}

export const TransactionPagination: FC<Props> = ({ page, limit, total }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsPage}.pagination`);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set(PAGE_SEARCH_PARAM, String(nextPage));
    router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false });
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

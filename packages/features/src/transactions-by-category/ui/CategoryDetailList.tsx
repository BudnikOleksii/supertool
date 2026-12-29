import type { FC, ReactNode } from 'react';

import { getTranslations } from 'next-intl/server';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getTransactionsByCategoryDetailPath } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CategoryDetailList.module.scss';

interface RedirectWhenPageOutOfRangeParams {
  page: number;
  total: number;
  period: string;
  categoryId: string;
  locale: string;
}

const redirectWhenPageOutOfRange = ({
  page,
  total,
  period,
  categoryId,
  locale,
}: RedirectWhenPageOutOfRangeParams): void => {
  const lastPage = Math.ceil(total / DEFAULT_PAGE_SIZE);

  if (page <= lastPage) {
    return;
  }

  redirect({
    href: {
      pathname: getTransactionsByCategoryDetailPath(categoryId),
      query: {
        [PERIOD_SEARCH_PARAM]: period,
        ...(lastPage > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(lastPage) } : {}),
      },
    },
    locale,
  });
};

interface SelectionAreaParams {
  visibleIdList: string[];
  children: ReactNode;
}

export type RenderSelectionArea = (params: SelectionAreaParams) => ReactNode;

export type RenderSelect = (params: { id: string }) => ReactNode;

export type RenderPagination = (params: {
  page: number;
  limit: number;
  total: number;
}) => ReactNode;

interface Props {
  transactionsApi: TransactionsApi;
  dateFrom: string;
  dateTo: string;
  period: string;
  categoryId: string;
  page: number;
  locale: string;
  renderSelectionArea: RenderSelectionArea;
  renderSelect: RenderSelect;
  renderPagination: RenderPagination;
}

const EMPTY_COUNT = 0;

export const CategoryDetailList: FC<Props> = async ({
  transactionsApi,
  dateFrom,
  dateTo,
  period,
  categoryId,
  page,
  locale,
  renderSelectionArea,
  renderSelect,
  renderPagination,
}) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsByCategory);

  const result = await fetchTransactions(
    transactionsApi,
    {
      dateFrom,
      dateTo,
      categoryId,
      page,
      limit: DEFAULT_PAGE_SIZE,
      sortBy: 'date',
      sortOrder: 'desc',
    },
    locale,
  );

  if (result.status === 'error') {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('detail.error.title')}
          </Typography>
          <Typography variant="body-m">{translate('detail.error.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  const { data, meta } = result.transactions;

  if (meta.total === EMPTY_COUNT) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('detail.empty.title')}
          </Typography>
          <Typography variant="body-m">{translate('detail.empty.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  redirectWhenPageOutOfRange({ page, total: meta.total, period, categoryId, locale });

  return renderSelectionArea({
    visibleIdList: data.map((transaction) => transaction.id),
    children: (
      <div className={styles.container}>
        <Card>
          <CardContent className={styles.content}>
            <ul className={styles.list}>
              {data.map((transaction) => (
                <li key={transaction.id} className={styles.item}>
                  {renderSelect({ id: transaction.id })}
                  <div className={styles.itemBody}>
                    <div className={styles.primary}>
                      <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
                        {formatAmount(transaction.amount, transaction.currency, locale)}
                      </Typography>
                      <Badge
                        variant={
                          transaction.type === TRANSACTION_TYPE.income ? 'success' : 'secondary'
                        }
                      >
                        {translate(
                          transaction.type === TRANSACTION_TYPE.income
                            ? 'typeIncome'
                            : 'typeExpense',
                        )}
                      </Badge>
                    </div>
                    <div className={styles.secondary}>
                      <Typography variant="body-s" className={styles.category}>
                        {getCategoryLabel(transaction)}
                      </Typography>
                      <Typography variant="body-s" className={styles.date}>
                        {formatTransactionDate(transaction.date, locale)}
                      </Typography>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        {renderPagination(meta)}
      </div>
    ),
  });
};

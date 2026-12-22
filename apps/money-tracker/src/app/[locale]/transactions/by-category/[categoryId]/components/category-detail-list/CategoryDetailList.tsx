import type { FC } from 'react';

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
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { BulkDeleteProvider } from '../../../../../../../components/bulk-delete/BulkDeleteProvider';
import { TransactionSelectCheckbox } from '../../../../../../../components/bulk-delete/TransactionSelectCheckbox';
import { TransactionPagination } from '../../../../components/transaction-pagination/TransactionPagination';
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

interface Props {
  transactionsApi: TransactionsApi;
  dateFrom: string;
  dateTo: string;
  period: string;
  categoryId: string;
  page: number;
  locale: string;
}

const EMPTY_COUNT = 0;
const INCOME_TYPE = 'income';

export const CategoryDetailList: FC<Props> = async ({
  transactionsApi,
  dateFrom,
  dateTo,
  period,
  categoryId,
  page,
  locale,
}) => {
  const [translate, translateBulk] = await Promise.all([
    getTranslations(I18N_NAMESPACE.transactionsByCategoryPage),
    getTranslations(`${I18N_NAMESPACE.transactionsPage}.bulkDelete`),
  ]);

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
          <Typography variant="title-s">{translate('detail.error.title')}</Typography>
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
          <Typography variant="title-s">{translate('detail.empty.title')}</Typography>
          <Typography variant="body-m">{translate('detail.empty.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  redirectWhenPageOutOfRange({ page, total: meta.total, period, categoryId, locale });

  const selectLabel = translateBulk('selectRow');

  return (
    <BulkDeleteProvider
      visibleIdList={data.map((transaction) => transaction.id)}
      view={{ kind: 'byCategory', categoryId }}
    >
      <div className={styles.container}>
        <Card>
          <CardContent className={styles.content}>
            <ul className={styles.list}>
              {data.map((transaction) => (
                <li key={transaction.id} className={styles.item}>
                  <TransactionSelectCheckbox id={transaction.id} label={selectLabel} />
                  <div className={styles.itemBody}>
                    <div className={styles.primary}>
                      <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
                        {formatAmount(transaction.amount, transaction.currency, locale)}
                      </Typography>
                      <Badge variant={transaction.type === INCOME_TYPE ? 'success' : 'secondary'}>
                        {translate(transaction.type === INCOME_TYPE ? 'typeIncome' : 'typeExpense')}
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
        <TransactionPagination page={meta.page} limit={meta.limit} total={meta.total} />
      </div>
    </BulkDeleteProvider>
  );
};

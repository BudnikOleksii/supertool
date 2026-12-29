import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  TransactionResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DashboardRecentTransactions.module.scss';

interface Props {
  transactionsApi: TransactionsApi;
  dateFrom: string;
  dateTo: string;
  locale: string;
  type?: TransactionType | undefined;
}

const RECENT_TRANSACTIONS_LIMIT = 5;
const EMPTY_LIST_LENGTH = 0;
const FIRST_PAGE = 1;
const INCOME_TYPE = 'income';

const formatRecentAmount = (
  { amount, currency }: Pick<TransactionResponseDto, 'amount' | 'currency'>,
  locale: string,
): string => (currency === NO_CURRENCY ? amount : formatAmount(amount, currency, locale));

export const DashboardRecentTransactions: FC<Props> = async ({
  transactionsApi,
  dateFrom,
  dateTo,
  locale,
  type,
}) => {
  const translate = await getTranslations(`${I18N_NAMESPACE.analytics}.recentTransactions`);

  const result = await fetchTransactions(
    transactionsApi,
    {
      dateFrom,
      dateTo,
      type,
      page: FIRST_PAGE,
      limit: RECENT_TRANSACTIONS_LIMIT,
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
            {translate('error.title')}
          </Typography>
          <Typography variant="body-m">{translate('error.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  const { data } = result.transactions;

  if (data.length === EMPTY_LIST_LENGTH) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('empty.title')}
          </Typography>
          <Typography variant="body-m">{translate('empty.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className={styles.content}>
        <div className={styles.header}>
          <Typography variant="title-s" tag="h2">
            {translate('title')}
          </Typography>
          <Link href={ROUTES.transactions} className={styles.viewAll}>
            {translate('viewAll')}
          </Link>
        </div>
        <ul className={styles.list}>
          {data.map((transaction) => (
            <li key={transaction.id} className={styles.item}>
              <div className={styles.primary}>
                <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
                  {formatRecentAmount(transaction, locale)}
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
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};

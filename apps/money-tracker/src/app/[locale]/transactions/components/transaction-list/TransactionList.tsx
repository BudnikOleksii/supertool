import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { TRANSACTION_SORT_BY } from '@supertool/config/src/api-limits/transaction-sort';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  TransactionResponseDto,
  TransactionSortBy,
} from '@supertool/core/src/api-contract/types.gen';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RenderRowActions, RenderSelect } from '../transaction-card/TransactionCard';

import { groupTransactionListByDate } from '../../utils/group-transaction-list-by-date';
import { TransactionCard } from '../transaction-card/TransactionCard';
import styles from './TransactionList.module.scss';

interface Props {
  transactionList: TransactionResponseDto[];
  locale: string;
  sortBy: TransactionSortBy;
  renderSelect: RenderSelect;
  renderRowActions: RenderRowActions;
}

export const TransactionList: FC<Props> = async ({
  transactionList,
  locale,
  sortBy,
  renderSelect,
  renderRowActions,
}) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsPage);

  const renderCard = (transaction: TransactionResponseDto) => (
    <TransactionCard
      key={transaction.id}
      transaction={transaction}
      locale={locale}
      typeLabel={translate(`type.${transaction.type}`)}
      renderSelect={renderSelect}
      renderRowActions={renderRowActions}
    />
  );

  if (sortBy !== TRANSACTION_SORT_BY.date) {
    return (
      <div className={styles.list}>
        <ul className={styles.cardList}>{transactionList.map(renderCard)}</ul>
      </div>
    );
  }

  const dateGroupList = groupTransactionListByDate(transactionList);

  return (
    <div className={styles.list}>
      {dateGroupList.map((group, groupIndex) => (
        <section key={`${group.date}-${String(groupIndex)}`} className={styles.dateGroup}>
          <div className={styles.dateHeader}>
            <Typography variant="body-s" fontWeight="semibold">
              {formatTransactionDate(group.date, locale)}
            </Typography>
          </div>
          <ul className={styles.cardList}>{group.transactionList.map(renderCard)}</ul>
        </section>
      ))}
    </div>
  );
};

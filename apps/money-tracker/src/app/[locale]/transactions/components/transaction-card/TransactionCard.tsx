import type { FC } from 'react';

import type {
  SortOrder,
  TransactionResponseDto,
  TransactionSortBy,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { TransactionSelectCheckbox } from '../../../../../components/bulk-delete/TransactionSelectCheckbox';
import { TransactionRowActions } from '../transaction-row-actions/TransactionRowActions';
import styles from './TransactionCard.module.scss';

interface Props {
  transaction: TransactionResponseDto;
  locale: string;
  typeLabel: string;
  selectLabel: string;
  period: string;
  page: number;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  sortBy: TransactionSortBy;
  sortOrder: SortOrder;
}

export const TransactionCard: FC<Props> = ({
  transaction,
  locale,
  typeLabel,
  selectLabel,
  period,
  page,
  type,
  categoryId,
  sortBy,
  sortOrder,
}) => {
  const formattedDate = formatTransactionDate(transaction.date, locale);
  const formattedAmount = formatAmount(transaction.amount, transaction.currency, locale);

  return (
    <li className={styles.card}>
      <TransactionSelectCheckbox id={transaction.id} label={selectLabel} />
      <div className={styles.info}>
        <div className={styles.primary}>
          <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
            {formattedAmount}
          </Typography>
          <Badge variant={transaction.type === 'income' ? 'success' : 'secondary'}>
            {typeLabel}
          </Badge>
        </div>
        <div className={styles.secondary}>
          <Typography variant="body-s" className={styles.category}>
            {getCategoryLabel(transaction)}
          </Typography>
          {transaction.note.trim() !== '' && (
            <Typography variant="body-s" className={styles.note}>
              {transaction.note}
            </Typography>
          )}
        </div>
      </div>
      <div className={styles.actions}>
        <TransactionRowActions
          id={transaction.id}
          period={period}
          page={page}
          type={type}
          categoryId={categoryId}
          sortBy={sortBy}
          sortOrder={sortOrder}
          formattedAmount={formattedAmount}
          formattedDate={formattedDate}
        />
      </div>
    </li>
  );
};

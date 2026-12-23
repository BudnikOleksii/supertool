import type { FC, ReactNode } from 'react';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './TransactionCard.module.scss';

export interface RowActionsParams {
  id: string;
  formattedAmount: string;
  formattedDate: string;
}

export type RenderRowActions = (params: RowActionsParams) => ReactNode;

export type RenderSelect = (params: { id: string }) => ReactNode;

interface Props {
  transaction: TransactionResponseDto;
  locale: string;
  typeLabel: string;
  renderSelect: RenderSelect;
  renderRowActions: RenderRowActions;
}

export const TransactionCard: FC<Props> = ({
  transaction,
  locale,
  typeLabel,
  renderSelect,
  renderRowActions,
}) => {
  const formattedDate = formatTransactionDate(transaction.date, locale);
  const formattedAmount = formatAmount(transaction.amount, transaction.currency, locale);

  return (
    <li className={styles.card}>
      {renderSelect({ id: transaction.id })}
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
        {renderRowActions({ id: transaction.id, formattedAmount, formattedDate })}
      </div>
    </li>
  );
};

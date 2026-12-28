import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { BadgeProps } from '@supertool/ui/src/badge/Badge';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecurringTransactionCard.module.scss';

const BADGE_VARIANT_BY_STATUS = {
  [RECURRING_TRANSACTION_STATUS.active]: 'outline',
  [RECURRING_TRANSACTION_STATUS.paused]: 'warning',
  [RECURRING_TRANSACTION_STATUS.finished]: 'ghost',
} as const satisfies Record<RecurringTransactionStatus, BadgeProps['variant']>;

interface Props {
  recurringTransaction: RecurringTransactionResponseDto;
  locale: string;
}

export const RecurringTransactionCard: FC<Props> = ({ recurringTransaction, locale }) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionsList);
  const { type, amount, currency, note, interval, step, status, nextDate, endDate } =
    recurringTransaction;

  return (
    <li className={styles.card}>
      <div className={styles.line}>
        <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
          {formatAmount(amount, currency, locale)}
        </Typography>
        <Badge variant={type === TRANSACTION_TYPE.income ? 'success' : 'secondary'}>
          {translate(`type.${type}`)}
        </Badge>
        <Badge variant={BADGE_VARIANT_BY_STATUS[status]}>{translate(`status.${status}`)}</Badge>
      </div>
      <div className={styles.line}>
        <Typography variant="body-s" className={styles.detail}>
          {getCategoryLabel(recurringTransaction)}
        </Typography>
        {note.trim() !== '' && (
          <Typography variant="body-s" className={styles.detail}>
            {note}
          </Typography>
        )}
      </div>
      <div className={styles.line}>
        <Typography variant="body-s">{translate(`interval.${interval}`, { step })}</Typography>
        {nextDate !== null && (
          <Typography variant="body-s">
            {translate('nextDate', { date: formatTransactionDate(nextDate, locale) })}
          </Typography>
        )}
        {endDate !== null && (
          <Typography variant="body-s">
            {translate('endDate', { date: formatTransactionDate(endDate, locale) })}
          </Typography>
        )}
      </div>
    </li>
  );
};

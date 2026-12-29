import type { FC } from 'react';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getRecurringTransactionEditPath } from '@supertool/config/src/routes/routes';
import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { getCategoryLabel } from '@supertool/entities/src/category/model/get-category-label';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import type { BadgeProps } from '@supertool/ui/src/badge/Badge';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RenderRowActions, RenderSelect } from '../recurring-transaction-list-slots';

import styles from './RecurringTransactionCard.module.scss';

const ICON_SIZE = 16;

const BADGE_VARIANT_BY_STATUS = {
  [RECURRING_TRANSACTION_STATUS.active]: 'outline',
  [RECURRING_TRANSACTION_STATUS.paused]: 'warning',
  [RECURRING_TRANSACTION_STATUS.finished]: 'ghost',
} as const satisfies Record<RecurringTransactionStatus, BadgeProps['variant']>;

interface Props {
  recurringTransaction: RecurringTransactionResponseDto;
  listQuery: Record<string, string>;
  locale: string;
  renderSelect: RenderSelect;
  renderRowActions: RenderRowActions;
}

export const RecurringTransactionCard: FC<Props> = ({
  recurringTransaction,
  listQuery,
  locale,
  renderSelect,
  renderRowActions,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionsList);
  const { id, type, amount, currency, note, interval, step, status, nextDate, endDate } =
    recurringTransaction;
  const formattedAmount = formatAmount(amount, currency, locale);
  const formattedInterval = translate(`interval.${interval}`, { step });

  return (
    <li className={styles.card}>
      {renderSelect({ id })}
      <div className={styles.content}>
        <div className={styles.line}>
          <Typography variant="body-m" fontWeight="semibold" className={styles.amount}>
            {formattedAmount}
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
          <Typography variant="body-s">{formattedInterval}</Typography>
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
      </div>
      <Button
        component={Link}
        href={{ pathname: getRecurringTransactionEditPath(id), query: listQuery }}
        variant="ghost"
        size="icon"
        aria-label={translate('edit')}
      >
        <Pencil size={ICON_SIZE} />
      </Button>
      {renderRowActions({ id, status, formattedAmount, formattedInterval })}
    </li>
  );
};

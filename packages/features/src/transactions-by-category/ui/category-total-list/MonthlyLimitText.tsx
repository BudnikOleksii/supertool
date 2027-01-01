import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { ByCategoryMonthlyLimitDto } from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { cn } from '@supertool/ui/src/lib/utils';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './MonthlyLimitText.module.scss';

interface Props {
  monthlyLimit: ByCategoryMonthlyLimitDto;
  locale: string;
}

export const MonthlyLimitText: FC<Props> = ({
  monthlyLimit: { amount, currency, comparison },
  locale,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsByCategory}.monthlyLimit`);

  return (
    <Typography
      variant="body-s"
      tag="span"
      className={cn(styles.text, comparison?.result === 'over' && styles.over)}
    >
      {comparison === null
        ? translate('otherCurrency', { currency })
        : translate(comparison.result, {
            amount: formatAmount(comparison.amount, currency, locale),
            limit: formatAmount(amount, currency, locale),
          })}
    </Typography>
  );
};

import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './TransactionEmptyState.module.scss';

type EmptyStateVariant = 'emptyMonth' | 'noMatches' | 'noSearchMatches';

interface Props {
  variant: EmptyStateVariant;
  period: string;
  clearQuery?: Record<string, string> | undefined;
}

const COPY_KEY_BY_VARIANT: Record<EmptyStateVariant, string> = {
  emptyMonth: 'empty',
  noMatches: 'noMatches',
  noSearchMatches: 'noSearchMatches',
};

export const TransactionEmptyState: FC<Props> = async ({ variant, period, clearQuery }) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsPage);
  const copyKey = COPY_KEY_BY_VARIANT[variant];
  const hasClearAction = variant === 'noMatches' || variant === 'noSearchMatches';

  return (
    <div className={styles.container}>
      <Typography variant="title-s">{translate(`${copyKey}.title`)}</Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate(`${copyKey}.description`)}
      </Typography>
      {hasClearAction && (
        <Button
          component={Link}
          href={{
            pathname: ROUTES.transactions,
            query: clearQuery ?? { [PERIOD_SEARCH_PARAM]: period },
          }}
          variant="outline"
        >
          {translate(`${copyKey}.clear`)}
        </Button>
      )}
    </div>
  );
};

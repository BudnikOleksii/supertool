import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { TransactionsSearchParams } from '../../model/parse-transactions-search-params';

import { getEmptyState } from '../../model/get-empty-state';
import styles from './TransactionEmptyState.module.scss';

interface Props {
  params: TransactionsSearchParams;
}

export const TransactionEmptyState: FC<Props> = async ({ params }) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsList);
  const { titleKey, descriptionKey, clear, allMonthsQuery } = getEmptyState(params);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2">
        {translate(titleKey)}
      </Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate(descriptionKey)}
      </Typography>
      {clear !== undefined && (
        <div className={styles.actions}>
          <Button
            component={Link}
            href={{ pathname: ROUTES.transactions, query: clear.query }}
            variant="outline"
          >
            {translate(clear.labelKey)}
          </Button>
          {allMonthsQuery !== undefined && (
            <Button
              component={Link}
              href={{ pathname: ROUTES.transactions, query: allMonthsQuery }}
              variant="outline"
            >
              {translate('searchInAllMonths')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

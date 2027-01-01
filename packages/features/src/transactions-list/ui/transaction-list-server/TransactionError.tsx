import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './TransactionError.module.scss';

interface Props {
  isAllMonths: boolean;
}

export const TransactionError: FC<Props> = async ({ isAllMonths }) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsList);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2">
        {translate('error.title')}
      </Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate(isAllMonths ? 'error.allMonthsDescription' : 'error.description')}
      </Typography>
    </div>
  );
};

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecurringTransactionMessage.module.scss';

interface Props {
  copyKey: 'empty' | 'noMatches' | 'error';
}

export const RecurringTransactionMessage: FC<Props> = ({ copyKey }) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionsList);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2">
        {translate(`${copyKey}.title`)}
      </Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate(`${copyKey}.description`)}
      </Typography>
    </div>
  );
};

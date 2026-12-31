import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './WeekError.module.scss';

export const WeekError: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryWeek}.error`);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2">
        {translate('title')}
      </Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate('description')}
      </Typography>
    </div>
  );
};

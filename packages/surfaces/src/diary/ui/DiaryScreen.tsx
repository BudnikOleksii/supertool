import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DiaryScreen.module.scss';

export const DiaryScreen: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.diarySurface);

  return (
    <div className={styles.container}>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <Typography className={styles.description} variant="body-m">
        {translate('description')}
      </Typography>
    </div>
  );
};

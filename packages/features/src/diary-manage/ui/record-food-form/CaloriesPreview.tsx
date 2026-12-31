import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CaloriesPreview.module.scss';

interface Props {
  calories: number | null;
}

export const CaloriesPreview: FC<Props> = ({ calories }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);

  return (
    <div aria-live="polite">
      {calories !== null && (
        <Typography variant="body-m" tag="p" className={styles.preview}>
          {translate('preview', { calories })}
        </Typography>
      )}
    </div>
  );
};

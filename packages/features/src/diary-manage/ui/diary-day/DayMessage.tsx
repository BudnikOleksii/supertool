import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DayMessage.module.scss';

interface Props {
  copyKey: 'empty' | 'error';
}

export const DayMessage: FC<Props> = ({ copyKey }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.${copyKey}`);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag={copyKey === 'error' ? 'h2' : 'h3'}>
        {translate('title')}
      </Typography>
      <Typography variant="body-m" className={styles.description}>
        {translate('description')}
      </Typography>
    </div>
  );
};

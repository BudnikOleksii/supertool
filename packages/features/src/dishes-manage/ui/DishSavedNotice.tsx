'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

import styles from './DishSavedNotice.module.scss';
import { useDishFormContext } from './form-context/dish-form-context';

export const DishSavedNotice: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.dishesManage);
  const { savedName } = useDishFormContext();

  if (savedName === null) {
    return null;
  }

  return (
    <Alert>
      <AlertDescription className={styles.description}>
        {translate('saved', { name: savedName })}
      </AlertDescription>
    </Alert>
  );
};

'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Button } from '@supertool/ui/src/button/Button';

import { useDishFormContext } from './form-context/dish-form-context';

interface Props {
  isFirst?: boolean;
}

export const AddDishButton: FC<Props> = ({ isFirst = false }) => {
  const translate = useTranslations(I18N_NAMESPACE.dishesManage);
  const { openForm } = useDishFormContext();

  return (
    <Button
      variant={isFirst ? 'outline' : 'primary'}
      onClick={() => {
        openForm(null);
      }}
    >
      {translate(isFirst ? 'addFirst' : 'add')}
    </Button>
  );
};

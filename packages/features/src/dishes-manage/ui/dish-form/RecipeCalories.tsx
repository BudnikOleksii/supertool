'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecipeCalories.module.scss';

type Props = Pick<DishResponseDto, 'measure' | 'calories'>;

export const RecipeCalories: FC<Props> = ({ measure, calories }) => {
  const translate = useTranslations(I18N_NAMESPACE.dishesManage);

  return (
    <div className={styles.container}>
      <Typography variant="body-m" fontWeight="semibold" className={styles.calories}>
        {translate(`calories.${measure}`, { calories })}
      </Typography>
      <Typography variant="body-s" className={styles.note}>
        {translate('form.recipeCalories')}
      </Typography>
    </div>
  );
};

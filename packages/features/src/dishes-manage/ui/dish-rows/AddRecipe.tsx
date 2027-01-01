'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getNewRecipeForDishPath } from '@supertool/config/src/routes/routes';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecipeOrigin.module.scss';

interface Props {
  dish: DishResponseDto;
}

export const AddRecipe: FC<Props> = ({ dish: { id, name, isIngredient } }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.recipe`);

  if (isIngredient) {
    return (
      <Typography variant="body-s" className={styles.hint}>
        {translate('ingredientHint')}
      </Typography>
    );
  }

  return (
    <Link
      href={getNewRecipeForDishPath(id)}
      aria-label={translate('addFor', { name })}
      className={styles.link}
    >
      <Typography variant="body-s" tag="span">
        {translate('add')}
      </Typography>
    </Link>
  );
};

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RecipeFormValues } from '../../../model/recipe-form-schema';

import { previewIngredientCalories } from '../../../model/preview-recipe-calories';
import styles from './IngredientCalories.module.scss';

interface Props {
  index: number;
}

export const IngredientCalories: FC<Props> = ({ index }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients`);
  const { control } = useFormContext<RecipeFormValues>();
  const calories = previewIngredientCalories(
    useWatch({ control, name: `ingredientList.${index}` }),
  );

  return (
    calories !== null && (
      <Typography variant="body-m" tag="p" className={styles.calories}>
        {translate('calories', { calories })}
      </Typography>
    )
  );
};

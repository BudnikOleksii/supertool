import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecipeCaloriesSummary } from '@supertool/entities/src/recipe/ui/RecipeCaloriesSummary';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { previewRecipeCalories } from '../../model/preview-recipe-calories';
import styles from './CaloriesPreview.module.scss';

export const CaloriesPreview: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.calories`);
  const { control } = useFormContext<RecipeFormValues>();
  const titleId = useId();
  const [ingredientList, recipeYield] = useWatch({ control, name: ['ingredientList', 'yield'] });
  const preview = previewRecipeCalories({ ingredientList, yield: recipeYield });

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <Typography id={titleId} variant="title-s" tag="h2">
        {translate('title')}
      </Typography>
      <div aria-live="polite">
        {preview === null ? (
          <Typography variant="body-m" className={styles.hint}>
            {translate('unfinished')}
          </Typography>
        ) : (
          <RecipeCaloriesSummary {...preview} />
        )}
      </div>
    </section>
  );
};

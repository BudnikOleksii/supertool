import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { RecipeCaloriesSummary } from '@supertool/entities/src/recipe/ui/RecipeCaloriesSummary';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { previewRecipeCalories } from '../../model/preview-recipe-calories';
import { DishCaloriesChange } from './calories-preview/DishCaloriesChange';
import styles from './CaloriesPreview.module.scss';

interface Props {
  dish: DishResponseDto | null;
}

export const CaloriesPreview: FC<Props> = ({ dish }) => {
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
          <>
            <RecipeCaloriesSummary {...preview} />
            {dish !== null && <DishCaloriesChange dish={dish} calories={preview.calories} />}
          </>
        )}
      </div>
    </section>
  );
};

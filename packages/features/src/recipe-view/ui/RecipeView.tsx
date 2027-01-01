import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  RecipeIngredientResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { findNamesWithoutCalories } from '@supertool/entities/src/recipe/model/find-names-without-calories';
import { RecipeCaloriesSummary } from '@supertool/entities/src/recipe/ui/RecipeCaloriesSummary';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecipeView.module.scss';

const EMPTY_COUNT = 0;

interface Props {
  recipe: RecipeResponseDto;
  renderActions?: () => ReactNode;
}

export const RecipeView: FC<Props> = ({
  recipe: { name, ingredientList, stepList, yield: recipeYield, calories },
  renderActions,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.recipeView);
  const ingredientsTitleId = useId();
  const stepsTitleId = useId();
  const yieldTitleId = useId();
  const caloriesTitleId = useId();

  const getQuantityText = ({ quantity, unit }: RecipeIngredientResponseDto): string | null =>
    quantity === null || unit === null ? null : translate(`quantity.${unit}`, { quantity });

  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l" tag="h1" className={styles.text}>
          {name}
        </Typography>
        {renderActions?.()}
      </header>

      {ingredientList.length > EMPTY_COUNT && (
        <section aria-labelledby={ingredientsTitleId} className={styles.section}>
          <Typography id={ingredientsTitleId} variant="title-m" tag="h2">
            {translate('ingredients')}
          </Typography>
          <ul>
            {ingredientList.map((ingredient) => (
              <li key={ingredient.id} className={styles.ingredient}>
                <Typography variant="body-l" tag="span" className={styles.text}>
                  {ingredient.name}
                </Typography>
                <span className={styles.amount}>
                  {ingredient.quantity !== null && (
                    <Typography variant="body-l" tag="span" className={styles.quantity}>
                      {getQuantityText(ingredient)}
                    </Typography>
                  )}
                  {ingredient.calories !== null && (
                    <Typography variant="body-s" tag="span" className={styles.calories}>
                      {translate('ingredientCalories', { calories: ingredient.calories })}
                    </Typography>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recipeYield !== null && (
        <section aria-labelledby={yieldTitleId} className={styles.section}>
          <Typography id={yieldTitleId} variant="title-m" tag="h2">
            {translate('yield.title')}
          </Typography>
          <Typography variant="body-l">
            {translate(`yield.${recipeYield.unit}`, { quantity: recipeYield.quantity })}
          </Typography>
        </section>
      )}

      <section aria-labelledby={caloriesTitleId} className={styles.section}>
        <Typography id={caloriesTitleId} variant="title-m" tag="h2">
          {translate('calories')}
        </Typography>
        <RecipeCaloriesSummary
          calories={calories}
          nameWithoutCaloriesList={findNamesWithoutCalories(ingredientList)}
        />
      </section>

      {stepList.length > EMPTY_COUNT && (
        <section aria-labelledby={stepsTitleId} className={styles.section}>
          <Typography id={stepsTitleId} variant="title-m" tag="h2">
            {translate('steps')}
          </Typography>
          <ol className={styles.steps}>
            {[...stepList.entries()].map(([index, step]) => (
              <li key={index}>
                <Typography
                  variant="title-m"
                  tag="p"
                  fontWeight="regular"
                  className={styles.stepText}
                >
                  {step}
                </Typography>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
};

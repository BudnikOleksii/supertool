import type { FC } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { DISH_MAX_CALORIES } from '@supertool/config/src/api-limits/dish';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { CaloriesPerMeasure } from './CaloriesPerMeasure';
import styles from './RecipeCaloriesSummary.module.scss';

const EMPTY_COUNT = 0;

interface Props {
  calories: RecipeResponseDto['calories'];
  nameWithoutCaloriesList: string[];
}

export const RecipeCaloriesSummary: FC<Props> = ({
  calories: { wholeRecipe, perMeasure, measure, problemList },
  nameWithoutCaloriesList,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.recipeCalories);
  const format = useFormatter();
  const shownProblemList = problemList.filter(
    (problem) =>
      problem !== 'noCountedIngredient' || nameWithoutCaloriesList.length === EMPTY_COUNT,
  );

  return (
    <div className={styles.container}>
      {wholeRecipe !== null && (
        <Typography variant="body-m">
          {translate('wholeRecipe', { calories: wholeRecipe })}
        </Typography>
      )}
      {perMeasure !== null && measure !== null && (
        <Typography variant="body-l" fontWeight="semibold">
          <CaloriesPerMeasure calories={perMeasure} measure={measure} />
        </Typography>
      )}
      {shownProblemList.map((problem) => (
        <Typography key={problem} variant="body-m" className={styles.hint}>
          {translate(`problem.${problem}`, {
            max: DISH_MAX_CALORIES,
            names: format.list(nameWithoutCaloriesList),
          })}
        </Typography>
      ))}
    </div>
  );
};

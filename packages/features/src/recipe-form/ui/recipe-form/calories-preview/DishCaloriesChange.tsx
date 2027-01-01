import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  DishResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { Typography } from '@supertool/ui/src/typography/Typography';

interface Props {
  dish: DishResponseDto;
  calories: RecipeResponseDto['calories'];
}

export const DishCaloriesChange: FC<Props> = ({ dish, calories: { perMeasure, measure } }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.calories`);

  if (dish.areCaloriesFromRecipe || perMeasure === null || measure === null) {
    return null;
  }

  return (
    <Typography variant="body-m">
      {translate('dishChange', {
        before: translate(`perMeasure.${dish.measure}`, { calories: dish.calories }),
        after: translate(`perMeasure.${measure}`, { calories: perMeasure }),
      })}
    </Typography>
  );
};

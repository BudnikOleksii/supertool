import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

interface Props {
  calories: number;
  measure: DishMeasure;
}

export const CaloriesPerMeasure: FC<Props> = ({ calories, measure }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeCalories}.perMeasure`);

  return translate(measure, { calories });
};

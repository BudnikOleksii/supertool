import type { ComponentProps, FC } from 'react';

import { useTranslations } from 'next-intl';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
} from '@supertool/config/src/api-limits/food-diary';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

import { EntryField } from './EntryField';

const BOUNDS_BY_MEASURE: Record<DishMeasure, Record<string, number>> = {
  portion: { max: DIARY_MAX_PORTIONS },
  hundredGrams: { min: DIARY_MIN_GRAMS, max: DIARY_MAX_GRAMS },
};

interface Props extends Omit<ComponentProps<typeof EntryField>, 'label' | 'errorMessage'> {
  measure: DishMeasure;
  errorKey: string | undefined;
}

export const QuantityField: FC<Props> = ({ measure, errorKey, ...fieldProps }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);

  return (
    <EntryField
      {...fieldProps}
      label={translate(`quantityLabel.${measure}`)}
      inputMode="decimal"
      errorMessage={
        errorKey && translateError(`${errorKey}.${measure}`, BOUNDS_BY_MEASURE[measure])
      }
    />
  );
};

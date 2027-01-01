import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import { DIARY_MAX_PORTIONS } from '@supertool/config/src/api-limits/food-diary';
import {
  RECIPE_QUANTITY_UNIT_LIST,
  RECIPE_YIELD_MAX_GRAMS,
  RECIPE_YIELD_MIN_GRAMS,
} from '@supertool/config/src/api-limits/recipe';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { LabelledField } from './LabelledField';
import styles from './YieldFields.module.scss';

const BOUNDS_BY_UNIT = {
  grams: { min: RECIPE_YIELD_MIN_GRAMS, max: RECIPE_YIELD_MAX_GRAMS },
  portions: { max: DIARY_MAX_PORTIONS },
};

export const YieldFields: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.yield`);
  const translateUnit = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients.unit`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const { register, control, getValues, formState } = useFormContext<RecipeFormValues>();
  const titleId = useId();
  const unit = getValues('yield.unit');

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <Typography id={titleId} variant="title-s" tag="h2">
        {translate('title')}
      </Typography>
      <Typography variant="body-s" className={styles.hint}>
        {translate('hint')}
      </Typography>
      <div className={styles.fields}>
        <LabelledField
          label={translate('quantityLabel')}
          errorMessage={
            formState.errors.yield?.quantity &&
            translateError(`yieldInvalid.${unit}`, BOUNDS_BY_UNIT[unit])
          }
          renderControl={(fieldProps) => (
            <Input
              {...fieldProps}
              inputMode="decimal"
              autoComplete="off"
              {...register('yield.quantity')}
            />
          )}
        />
        <LabelledField
          label={translate('unitLabel')}
          errorMessage={undefined}
          renderControl={({ id }) => (
            <Controller
              name="yield.unit"
              control={control}
              rules={{ deps: ['yield.quantity'] }}
              render={({ field: { value: unitValue, onChange: handleUnitChange } }) => (
                <Select
                  id={id}
                  value={unitValue}
                  onValueChange={handleUnitChange}
                  ariaLabel={translate('unitOf')}
                  optionList={RECIPE_QUANTITY_UNIT_LIST.map((value) => ({
                    value,
                    label: translateUnit(value),
                  }))}
                />
              )}
            />
          )}
        />
      </div>
    </section>
  );
};

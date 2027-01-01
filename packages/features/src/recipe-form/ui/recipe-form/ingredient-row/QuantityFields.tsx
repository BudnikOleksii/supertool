import type { FC, RefObject } from 'react';

import { useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
} from '@supertool/config/src/api-limits/food-diary';
import { RECIPE_QUANTITY_UNIT_LIST } from '@supertool/config/src/api-limits/recipe';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { RecipeFormValues } from '../../../model/recipe-form-schema';

import { LabelledField } from '../LabelledField';

const FIRST_NUMBER = 1;
const BOUNDS_BY_UNIT = {
  grams: { min: DIARY_MIN_GRAMS, max: DIARY_MAX_GRAMS },
  portions: { max: DIARY_MAX_PORTIONS },
};

interface Props {
  index: number;
  isUnitFixed: boolean;
  quantityRef: RefObject<HTMLInputElement | null>;
}

export const QuantityFields: FC<Props> = ({ index, isUnitFixed, quantityRef }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const { register, control, getValues, formState } = useFormContext<RecipeFormValues>();
  const number = index + FIRST_NUMBER;
  const error = formState.errors.ingredientList?.[index]?.quantity;
  const unit = getValues(`ingredientList.${index}.unit`);
  const { ref: registerQuantity, ...quantityField } = register(`ingredientList.${index}.quantity`, {
    deps: [`ingredientList.${index}.name`],
  });

  return (
    <>
      <LabelledField
        label={translate('quantityLabel')}
        errorMessage={error && translateError(`quantityInvalid.${unit}`, BOUNDS_BY_UNIT[unit])}
        renderControl={(fieldProps) => (
          <Input
            {...fieldProps}
            aria-label={translate('quantityOf', { number })}
            inputMode="decimal"
            autoComplete="off"
            {...quantityField}
            ref={(element) => {
              registerQuantity(element);
              quantityRef.current = element;
            }}
          />
        )}
      />
      <LabelledField
        label={translate('unitLabel')}
        errorMessage={undefined}
        renderControl={({ id }) => (
          <Controller
            name={`ingredientList.${index}.unit`}
            control={control}
            rules={{ deps: [`ingredientList.${index}.quantity`] }}
            render={({ field: { value: unitValue, onChange: handleUnitChange } }) => (
              <Select
                id={id}
                value={unitValue}
                onValueChange={handleUnitChange}
                disabled={isUnitFixed}
                ariaLabel={translate('unitOf', { number })}
                optionList={RECIPE_QUANTITY_UNIT_LIST.map((value) => ({
                  value,
                  label: translate(`unit.${value}`),
                }))}
              />
            )}
          />
        )}
      />
    </>
  );
};

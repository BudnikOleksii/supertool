import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
} from '@supertool/config/src/api-limits/food-diary';
import { RECIPE_QUANTITY_UNIT_LIST } from '@supertool/config/src/api-limits/recipe';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import styles from './IngredientRow.module.scss';
import { LabelledField } from './LabelledField';

const FIRST_NUMBER = 1;
const BOUNDS_BY_UNIT = {
  grams: { min: DIARY_MIN_GRAMS, max: DIARY_MAX_GRAMS },
  portions: { max: DIARY_MAX_PORTIONS },
};

interface Props {
  index: number;
}

export const IngredientRow: FC<Props> = ({ index }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const { register, control, getValues, formState } = useFormContext<RecipeFormValues>();
  const number = index + FIRST_NUMBER;
  const errors = formState.errors.ingredientList?.[index];
  const nameError = errors?.name?.message;
  const unit = getValues(`ingredientList.${index}.unit`);

  return (
    <div className={styles.row}>
      <LabelledField
        className={styles.name}
        label={translate('label', { number })}
        errorMessage={nameError && translateError(nameError, { maxLength: NAME_MAX_LENGTH })}
        renderControl={(fieldProps) => (
          <Input {...fieldProps} autoComplete="off" {...register(`ingredientList.${index}.name`)} />
        )}
      />
      <LabelledField
        label={translate('quantityLabel')}
        errorMessage={
          errors?.quantity && translateError(`quantityInvalid.${unit}`, BOUNDS_BY_UNIT[unit])
        }
        renderControl={(fieldProps) => (
          <Input
            {...fieldProps}
            aria-label={translate('quantityOf', { number })}
            inputMode="decimal"
            autoComplete="off"
            {...register(`ingredientList.${index}.quantity`, {
              deps: [`ingredientList.${index}.name`],
            })}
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
    </div>
  );
};

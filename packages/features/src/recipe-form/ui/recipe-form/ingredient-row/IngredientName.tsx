import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { CaloriesPerMeasure } from '@supertool/entities/src/recipe/ui/CaloriesPerMeasure';
import { Autocomplete } from '@supertool/ui/src/autocomplete/Autocomplete';
import { Button } from '@supertool/ui/src/button/Button';

import type { RecipeFormValues } from '../../../model/recipe-form-schema';

import { LabelledField } from '../LabelledField';
import styles from './IngredientName.module.scss';

const FIRST_NUMBER = 1;

interface Props {
  index: number;
  dishList: DishResponseDto[];
  onChoose: (dish: DishResponseDto) => void;
  onProductOpen: () => void;
}

export const IngredientName: FC<Props> = ({ index, dishList, onChoose, onProductOpen }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const { control, formState } = useFormContext<RecipeFormValues>();
  const number = index + FIRST_NUMBER;
  const errorKey = formState.errors.ingredientList?.[index]?.name?.message;

  const handleSelect = (id: string): void => {
    const dish = dishList.find((item) => item.id === id);

    if (dish !== undefined) {
      onChoose(dish);
    }
  };

  return (
    <div className={styles.container}>
      <LabelledField
        label={translate('label', { number })}
        errorMessage={errorKey && translateError(errorKey, { maxLength: NAME_MAX_LENGTH })}
        renderControl={(fieldProps) => (
          <Controller
            name={`ingredientList.${index}.name`}
            control={control}
            render={({ field: { ref, value, onChange: handleChange, onBlur: handleBlur } }) => (
              <Autocomplete
                {...fieldProps}
                ref={ref}
                value={value}
                optionList={dishList.map(({ id, name, measure, calories }) => ({
                  value: id,
                  label: name,
                  description: <CaloriesPerMeasure calories={calories} measure={measure} />,
                }))}
                listLabel={translate('suggestions')}
                onValueChange={handleChange}
                onOptionSelect={handleSelect}
                onBlur={handleBlur}
              />
            )}
          />
        )}
      />
      <Button
        variant="ghost"
        size="sm"
        className={styles.newProduct}
        aria-label={translate('newProductOf', { number })}
        onClick={onProductOpen}
      >
        {translate('newProduct')}
      </Button>
    </div>
  );
};

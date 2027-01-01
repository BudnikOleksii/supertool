import type { FC } from 'react';
import type { Control } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { Field, FieldContent, FieldLabel, FieldTitle } from '@supertool/ui/src/field/Field';
import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

interface Props {
  control: Control<DishFormValues>;
}

export const MeasureField: FC<Props> = ({ control }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.product`);

  return (
    <Field>
      <FieldLabel>
        <FieldTitle>{translate('measureLabel')}</FieldTitle>
      </FieldLabel>
      <FieldContent>
        <Controller
          name="measure"
          control={control}
          render={({ field: { value, onChange: handleChange } }) => (
            <RadioGroup
              value={value}
              onValueChange={handleChange}
              aria-label={translate('measureLabel')}
            >
              {DISH_MEASURE_LIST.map((measure) => (
                <RadioGroupItem key={measure} value={measure}>
                  {translate(`measure.${measure}`)}
                </RadioGroupItem>
              ))}
            </RadioGroup>
          )}
        />
      </FieldContent>
    </Field>
  );
};

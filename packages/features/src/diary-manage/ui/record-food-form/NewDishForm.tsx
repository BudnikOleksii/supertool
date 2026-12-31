import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';
import { Field, FieldContent, FieldLabel, FieldTitle } from '@supertool/ui/src/field/Field';
import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

import type { RecordNewDishAction } from '../../api/create-record-new-dish-action';
import type { NewDishFormValues } from '../../model/new-dish-form-schema';
import type { ShownDay } from '../../model/shown-day';
import type { RecordProps } from './record-props';

import { getDefaultQuantity } from '../../model/get-default-quantity';
import { newDishFormSchema } from '../../model/new-dish-form-schema';
import { previewCalories } from '../../model/preview-calories';
import { EntryField } from '../entry-field/EntryField';
import { QuantityField } from '../entry-field/QuantityField';
import { CaloriesPreview } from './CaloriesPreview';
import styles from './NewDishForm.module.scss';
import { RecordFormFrame } from './RecordFormFrame';

const EMPTY_VALUES: NewDishFormValues = {
  name: '',
  measure: DISH_MEASURE.portion,
  calories: '',
  quantity: getDefaultQuantity(DISH_MEASURE.portion),
};

const previewNewDish = ({ measure, calories, quantity }: NewDishFormValues): number | null => {
  const parsed = dishFormSchema.shape.calories.safeParse(calories);

  return parsed.success
    ? previewCalories({ measure, caloriesPerMeasure: Number(parsed.data), quantity })
    : null;
};

interface Props extends RecordProps {
  shownDay: ShownDay;
  recordAction: RecordNewDishAction;
  onNewDishRecorded: () => void;
  onOnlyDishStored: (dish: DishResponseDto, quantity: string) => void;
}

export const NewDishForm: FC<Props> = ({
  shownDay,
  recordAction,
  onNewDishRecorded,
  onOnlyDishStored,
  onRecord,
  ...frameProps
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<NewDishFormValues>({
    resolver: zodResolver(newDishFormSchema),
    defaultValues: EMPTY_VALUES,
  });
  const [measure, calories, quantity] = useWatch({
    control,
    name: ['measure', 'calories', 'quantity'],
  });

  const fillQuantity = (value: string): void => {
    const nextMeasure = DISH_MEASURE_LIST.find((option) => option === value);

    if (nextMeasure !== undefined) {
      setValue('quantity', getDefaultQuantity(nextMeasure));
      clearErrors('quantity');
    }
  };

  const handleRecord = (values: NewDishFormValues): void => {
    onRecord({
      request: async () => recordAction({ values, shownDay }),
      onRecorded: onNewDishRecorded,
      onFailed: ({ storedDish }) => {
        if (storedDish !== undefined) {
          onOnlyDishStored(storedDish, values.quantity);
        }
      },
    });
  };

  return (
    <RecordFormFrame {...frameProps} onSubmit={handleSubmit(handleRecord)}>
      <div className={styles.fields}>
        <EntryField
          label={translate('newDishNameLabel')}
          placeholder={translate('newDishNamePlaceholder')}
          errorMessage={
            errors.name?.message &&
            translateError(errors.name.message, { maxLength: NAME_MAX_LENGTH })
          }
          {...register('name')}
        />
        <Field>
          <FieldLabel>
            <FieldTitle>{translate('measureLabel')}</FieldTitle>
          </FieldLabel>
          <FieldContent>
            <Controller
              name="measure"
              control={control}
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={(nextMeasure) => {
                    field.onChange(nextMeasure);
                    fillQuantity(nextMeasure);
                  }}
                  aria-label={translate('measureLabel')}
                >
                  {DISH_MEASURE_LIST.map((option) => (
                    <RadioGroupItem key={option} value={option}>
                      {translate(`measure.${option}`)}
                    </RadioGroupItem>
                  ))}
                </RadioGroup>
              )}
            />
          </FieldContent>
        </Field>
        <EntryField
          label={translate(`newDishCaloriesLabel.${measure}`)}
          placeholder={translate('caloriesPlaceholder')}
          inputMode="numeric"
          errorMessage={
            errors.calories?.message &&
            translateError(errors.calories.message, {
              min: DISH_MIN_CALORIES,
              max: DISH_MAX_CALORIES,
            })
          }
          {...register('calories')}
        />
        <QuantityField
          measure={measure}
          errorKey={errors.quantity?.message}
          {...register('quantity')}
        />
      </div>
      <CaloriesPreview calories={previewNewDish({ name: '', measure, calories, quantity })} />
    </RecordFormFrame>
  );
};

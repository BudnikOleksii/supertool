import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Controller } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';

import type { RecordDishAction } from '../../api/create-record-dish-action';
import type { DishEntryFormValues } from '../../model/dish-entry-form-schema';
import type { ShownDay } from '../../model/shown-day';
import type { RecordProps } from './record-props';
import type { DishFormStart } from './use-record-way';

import { previewCalories } from '../../model/preview-calories';
import { QuantityField } from '../entry-field/QuantityField';
import { CaloriesPreview } from './CaloriesPreview';
import styles from './DishEntryForm.module.scss';
import { RecordFormFrame } from './RecordFormFrame';
import { useDishEntryForm } from './use-dish-entry-form';

interface Props extends RecordProps {
  dishList: DishResponseDto[];
  start: DishFormStart;
  shownDay: ShownDay;
  recordAction: RecordDishAction;
}

export const DishEntryForm: FC<Props> = ({
  dishList,
  start,
  shownDay,
  recordAction,
  onRecord,
  ...frameProps
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);
  const dishErrorId = useId();
  const {
    control,
    register,
    handleSubmit,
    setFocus,
    clearForm,
    fillQuantity,
    dish,
    quantity,
    errors,
  } = useDishEntryForm(dishList, start);

  const handleRecord = ({ quantity: recordedQuantity }: DishEntryFormValues): void => {
    if (dish === undefined) {
      return;
    }

    onRecord({
      dishId: dish.id,
      request: async () =>
        recordAction({
          dishId: dish.id,
          measure: dish.measure,
          values: { quantity: recordedQuantity },
          shownDay,
        }),
      onRecorded: () => {
        setFocus('dishId');
        clearForm();
      },
      onFailed: ({ code }) => {
        if (code === ErrorCode.NotFound) {
          clearForm();
        }
      },
    });
  };

  return (
    <RecordFormFrame {...frameProps} onSubmit={handleSubmit(handleRecord)}>
      <div className={styles.fields}>
        <Field>
          <FieldLabel>
            <FieldTitle>{translate('dishLabel')}</FieldTitle>
          </FieldLabel>
          <FieldContent>
            <Controller
              name="dishId"
              control={control}
              render={({ field }) => (
                <Combobox
                  ref={field.ref}
                  optionList={dishList.map(({ id, name, measure, calories }) => ({
                    value: id,
                    label: name,
                    description: translate(`dishCalories.${measure}`, { calories }),
                  }))}
                  value={field.value}
                  onValueChange={(chosenId) => {
                    field.onChange(chosenId);
                    fillQuantity(chosenId);
                  }}
                  fieldLabel={translate('dishLabel')}
                  placeholder={translate('dishPlaceholder')}
                  unknownValueLabel={translateError('dishNotFound')}
                  searchLabel={translate('dishSearch')}
                  emptyMessage={translate('dishNoMatches')}
                  error={errors.dishId !== undefined}
                  errorId={errors.dishId && dishErrorId}
                />
              )}
            />
          </FieldContent>
          {errors.dishId?.message && (
            <FieldError
              id={dishErrorId}
              errors={[{ message: translateError(errors.dishId.message) }]}
            />
          )}
        </Field>
        {dish !== undefined && (
          <QuantityField
            measure={dish.measure}
            errorKey={errors.quantity?.message}
            {...register('quantity')}
          />
        )}
      </div>
      <CaloriesPreview
        calories={
          dish === undefined
            ? null
            : previewCalories({
                measure: dish.measure,
                caloriesPerMeasure: dish.calories,
                quantity,
              })
        }
      />
    </RecordFormFrame>
  );
};

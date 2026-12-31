import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

import type { QuantityFormValues } from '../../model/quantity-form-schema';
import type { EntryFormProps } from './entry-form-props';

import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from '../../model/quantity-form-schema';
import { EntryFormFrame } from '../entry-field/EntryFormFrame';
import { QuantityField } from '../entry-field/QuantityField';

interface Props extends EntryFormProps {
  measure: DishMeasure;
  quantity: number | null;
}

export const QuantityEntryForm: FC<Props> = ({
  measure,
  quantity,
  inputRef,
  onSave,
  ...frameProps
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<QuantityFormValues>({
    resolver: zodResolver(QUANTITY_FORM_SCHEMA_BY_MEASURE[measure]),
    defaultValues: { quantity: String(quantity ?? '') },
  });
  const { ref: registerQuantity, ...quantityField } = register('quantity');

  return (
    <EntryFormFrame
      {...frameProps}
      onSubmit={handleSubmit((values) => {
        onSave({ measure, values });
      })}
    >
      <QuantityField
        measure={measure}
        errorKey={errors.quantity?.message}
        {...quantityField}
        ref={(element) => {
          registerQuantity(element);
          inputRef.current = element;
        }}
      />
    </EntryFormFrame>
  );
};

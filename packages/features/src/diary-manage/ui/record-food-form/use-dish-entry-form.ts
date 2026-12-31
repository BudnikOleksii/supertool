import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { DishEntryFormValues } from '../../model/dish-entry-form-schema';
import type { DishFormStart } from './use-record-way';

import { prepareDishEntryFormSchema } from '../../model/dish-entry-form-schema';
import { getDefaultQuantity } from '../../model/get-default-quantity';

const EMPTY_VALUES: DishEntryFormValues = { dishId: '', quantity: '' };

export const useDishEntryForm = (dishList: DishResponseDto[], start: DishFormStart) => {
  const findDish = (id: string): DishResponseDto | undefined =>
    dishList.find((dish) => dish.id === id);

  const { control, register, handleSubmit, reset, setFocus, setValue, clearErrors, formState } =
    useForm<DishEntryFormValues>({
      resolver: async (values, context, options) =>
        zodResolver(prepareDishEntryFormSchema(findDish(values.dishId)?.measure))(
          values,
          context,
          options,
        ),
      defaultValues: start.values ?? EMPTY_VALUES,
    });
  const [dishId, quantity] = useWatch({ control, name: ['dishId', 'quantity'] });
  const { focusedField } = start;

  useEffect(() => {
    if (focusedField !== null) {
      setFocus(focusedField);
    }
  }, [focusedField, setFocus]);

  const fillQuantity = (chosenId: string): void => {
    const dish = findDish(chosenId);

    setValue('quantity', dish === undefined ? '' : getDefaultQuantity(dish.measure));
    clearErrors('quantity');
  };

  const clearForm = (): void => {
    reset(EMPTY_VALUES);
  };

  return {
    control,
    register,
    handleSubmit,
    setFocus,
    clearForm,
    fillQuantity,
    dish: findDish(dishId),
    quantity,
    errors: formState.errors,
  };
};

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';

const getDefaultValues = (dish: DishResponseDto | null): DishFormValues =>
  dish === null
    ? { name: '', measure: DISH_MEASURE.portion, calories: '' }
    : { name: dish.name, measure: dish.measure, calories: String(dish.calories) };

export const useDishForm = (dish: DishResponseDto | null) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<DishFormValues>({
    resolver: zodResolver(dishFormSchema),
    defaultValues: getDefaultValues(dish),
  });

  return { register, handleSubmit, control, errors };
};

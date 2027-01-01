import { useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { UNIT_BY_MEASURE } from '@supertool/config/src/api-limits/recipe';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { RecipeFormValues } from '../../../model/recipe-form-schema';

export const useIngredientLink = (index: number) => {
  const path = `ingredientList.${index}` as const;
  const { control, setValue, setFocus, clearErrors } = useFormContext<RecipeFormValues>();
  const [link, name] = useWatch({ control, name: [`${path}.link`, `${path}.name`] });
  const quantityRef = useRef<HTMLInputElement>(null);
  const isNameFocusNeededRef = useRef(false);

  useEffect(() => {
    if (link === null && isNameFocusNeededRef.current) {
      isNameFocusNeededRef.current = false;
      setFocus(`${path}.name`);
    }
  }, [link, path, setFocus]);

  const chooseDish = ({ id, name: dishName, measure, calories }: DishResponseDto): void => {
    setValue(`${path}.name`, dishName, { shouldDirty: true });
    setValue(`${path}.unit`, UNIT_BY_MEASURE[measure]);
    setValue(`${path}.link`, { dishId: id, measure, caloriesPerMeasure: calories });
    clearErrors(path);
    quantityRef.current?.focus();
  };

  const removeLink = (): void => {
    isNameFocusNeededRef.current = true;
    setValue(`${path}.ingredientId`, null, { shouldDirty: true });
    setValue(`${path}.link`, null);
    clearErrors(`${path}.link`);
  };

  return { link, name, quantityRef, chooseDish, removeLink };
};

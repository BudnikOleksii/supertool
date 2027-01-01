import { useTransition } from 'react';

import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateDishAction } from '../../api/create-create-dish-action';
import type { UpdateDishAction } from '../../api/create-update-dish-action';
import type { DishListPlace } from '../../model/parse-dishes-search-params';

import { useFormState } from './use-form-state';

interface UseSaveDishParams {
  createAction: CreateDishAction;
  updateAction: UpdateDishAction;
  place: DishListPlace;
  locale: string;
  onSaved: (place: DishListPlace) => void;
}

export const useSaveDish = ({
  createAction,
  updateAction,
  place,
  locale,
  onSaved,
}: UseSaveDishParams) => {
  const { contextValue, isOpen, dish, errorCode, setErrorCode, closeForm, finishSave } =
    useFormState();
  const [isPending, startTransition] = useTransition();

  const handleSave = (values: DishFormValues): void => {
    setErrorCode(null);
    startTransition(async () => {
      const input = { values, place, locale };
      const result = await requestAction(async () =>
        dish === null
          ? createAction(input)
          : updateAction({ ...input, id: dish.id, isNameOnly: dish.areCaloriesFromRecipe }),
      );

      if (result.status === 'error') {
        setErrorCode(result.code);
        return;
      }

      finishSave(values.name);
      onSaved(result.place);
    });
  };

  const handleClose = (): void => {
    if (!isPending) {
      closeForm();
    }
  };

  return { contextValue, isOpen, isPending, dish, errorCode, handleClose, handleSave };
};

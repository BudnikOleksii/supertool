import { useState } from 'react';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { DishEntryFormValues } from '../../model/dish-entry-form-schema';
import type { RecordWay } from './record-way';

import { RECORD_WAY } from './record-way';

const EMPTY_LENGTH = 0;

export interface DishFormStart {
  values: DishEntryFormValues | null;
  focusedField: keyof DishEntryFormValues | null;
}

const UNTOUCHED_START: DishFormStart = { values: null, focusedField: null };

export const useRecordWay = (dishList: DishResponseDto[]) => {
  const [way, setWay] = useState<RecordWay>(
    dishList.length === EMPTY_LENGTH ? RECORD_WAY.food : RECORD_WAY.dish,
  );
  const [dishFormStart, setDishFormStart] = useState(UNTOUCHED_START);
  const [storedDish, setStoredDish] = useState<DishResponseDto | null>(null);

  const [failedDishId, setFailedDishId] = useState<string | null>(null);

  const isStoredDishMissing =
    storedDish !== null && dishList.every(({ id }) => id !== storedDish.id);

  const forgetStoredDish = (): void => {
    setStoredDish(null);
  };

  const chooseWay = (nextWay: RecordWay): void => {
    setWay(nextWay);
    setDishFormStart(UNTOUCHED_START);
    forgetStoredDish();
  };

  const openEmptyDishForm = (): void => {
    setWay(RECORD_WAY.dish);
    setDishFormStart({ values: null, focusedField: 'dishId' });
  };

  const openFormOfStoredDish = (dish: DishResponseDto, quantity: string): void => {
    setWay(RECORD_WAY.dish);
    setDishFormStart({ values: { dishId: dish.id, quantity }, focusedField: 'quantity' });
    setStoredDish(dish);
  };

  return {
    way,
    dishFormStart,
    availableDishList: isStoredDishMissing ? [storedDish, ...dishList] : dishList,
    isFailedDishStored: storedDish !== null && storedDish.id === failedDishId,
    setFailedDishId,
    forgetStoredDish,
    chooseWay,
    openEmptyDishForm,
    openFormOfStoredDish,
  };
};

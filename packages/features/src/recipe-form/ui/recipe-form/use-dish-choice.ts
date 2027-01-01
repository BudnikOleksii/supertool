import { useState } from 'react';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const useDishChoice = (loadedDishList: DishResponseDto[]) => {
  const [addedDishList, setAddedDishList] = useState<DishResponseDto[]>([]);
  const dishById = new Map(
    [...addedDishList, ...loadedDishList].map((dish) => [dish.id, dish] as const),
  );

  const addDish = (dish: DishResponseDto): void => {
    setAddedDishList((currentList) => [dish, ...currentList]);
  };

  return {
    dishList: [...dishById.values()].filter(({ recipeId }) => recipeId === null),
    addDish,
  };
};

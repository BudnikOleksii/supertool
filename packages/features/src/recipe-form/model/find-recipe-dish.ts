import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

export type RecipeDish =
  | { status: 'none' }
  | { status: 'ready'; dish: DishResponseDto }
  | { status: 'unavailable' }
  | { status: 'error' };

interface FindRecipeDishInput {
  dishId: string | null;
  dishList: DishResponseDto[] | null;
}

export const findRecipeDish = ({ dishId, dishList }: FindRecipeDishInput): RecipeDish => {
  if (dishId === null) {
    return { status: 'none' };
  }

  if (dishList === null) {
    return { status: 'error' };
  }

  const dish = dishList.find(({ id }) => id === dishId);

  return dish === undefined || dish.recipeId !== null || dish.isIngredient
    ? { status: 'unavailable' }
    : { status: 'ready', dish };
};

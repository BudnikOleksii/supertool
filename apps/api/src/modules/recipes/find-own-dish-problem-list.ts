import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';

interface FindOwnDishProblemListInput {
  dishId: string | undefined;
  ingredientList: RecipeIngredientDto[];
}

export const findOwnDishProblemList = ({
  dishId,
  ingredientList,
}: FindOwnDishProblemListInput): string[] =>
  dishId === undefined
    ? []
    : ingredientList.flatMap((ingredient, index) =>
        ingredient.dishId === dishId
          ? [`ingredientList.${index}.dishId must not be the dish of this recipe`]
          : [],
      );

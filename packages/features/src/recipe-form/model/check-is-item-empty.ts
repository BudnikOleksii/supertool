interface IngredientText {
  name: string;
  quantity: string;
}

interface StepText {
  text: string;
}

interface RecipeContent {
  ingredientList: IngredientText[];
  stepList: StepText[];
}

export const checkIsIngredientEmpty = ({ name, quantity }: IngredientText): boolean =>
  name.trim() === '' && quantity.trim() === '';

export const checkIsStepEmpty = ({ text }: StepText): boolean => text.trim() === '';

export const checkHasContent = ({ ingredientList, stepList }: RecipeContent): boolean =>
  !ingredientList.every(checkIsIngredientEmpty) || !stepList.every(checkIsStepEmpty);

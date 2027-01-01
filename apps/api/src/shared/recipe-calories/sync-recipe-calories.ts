import type {
  CaloriesSource,
  DishValues,
  IngredientDish,
  RecipeCaloriesRepository,
} from './recipe-calories.repository';

import { calculateStoredCalories } from './calculate-stored-calories';

type Links = Pick<
  RecipeCaloriesRepository,
  'findSource' | 'saveCalories' | 'createDish' | 'updateDish'
>;

type DishLinks = Links &
  Pick<RecipeCaloriesRepository, 'renameRecipe' | 'releaseIngredients' | 'updateIngredients'>;

const storeUnknownCalories = async (
  links: Links,
  recipeId: string,
  { name, dishId }: CaloriesSource,
): Promise<void> => {
  await links.saveCalories(recipeId, { calories: null, dishId });

  if (dishId !== null) {
    await links.updateDish(dishId, { name });
  }
};

const storeDish = async (
  links: Links,
  { userId, dishId }: CaloriesSource,
  values: DishValues,
): Promise<string> => {
  if (dishId === null) {
    return links.createDish(userId, values);
  }

  await links.updateDish(dishId, values);

  return dishId;
};

export const syncRecipeCalories = async (links: Links, recipeId: string): Promise<void> => {
  const source = await links.findSource(recipeId);
  const { calories, measure } = calculateStoredCalories(source.ingredientList, source.recipeYield);

  if (calories === null || measure === null) {
    await storeUnknownCalories(links, recipeId, source);
    return;
  }

  const dishId = await storeDish(links, source, { name: source.name, measure, calories });
  await links.saveCalories(recipeId, { calories, dishId });
};

const syncOneAfterAnother = async (links: Links, recipeIdList: string[]): Promise<void> => {
  const [recipeId, ...restList] = recipeIdList;

  if (recipeId !== undefined) {
    await syncRecipeCalories(links, recipeId);
    await syncOneAfterAnother(links, restList);
  }
};

export const followDishChange = async (
  links: DishLinks,
  before: IngredientDish,
  { name, measure, calories }: Pick<IngredientDish, 'name' | 'measure' | 'calories'>,
): Promise<void> => {
  if (before.recipeId !== null) {
    await links.renameRecipe(before.recipeId, name);
    return;
  }

  if (measure !== before.measure) {
    await links.releaseIngredients(before.id);
    return;
  }

  const recipeIdList = await links.updateIngredients(before.id, {
    name,
    caloriesPerMeasure: calories,
  });
  await syncOneAfterAnother(links, recipeIdList);
};

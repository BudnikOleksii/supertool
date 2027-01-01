import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

import type { IngredientDish } from '../../shared/recipe-calories/recipe-calories.repository';
import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';

import { MEASURE_BY_UNIT } from '../../shared/recipe-calories/measure-by-unit';

export interface StoredIngredient {
  id: string;
  name: string;
  quantity: number | null;
  unit: RecipeQuantityUnit | null;
  dishId: string | null;
  measure: DishMeasure | null;
  caloriesPerMeasure: number | null;
}

export interface IngredientValues extends Omit<StoredIngredient, 'id'> {
  id: string | null;
}

type Origin = Pick<IngredientValues, 'name' | 'dishId' | 'measure' | 'caloriesPerMeasure'>;
type OriginResult = { origin: Origin } | { problem: string } | { isDishUnknown: true };

interface ResolveIngredientListInput {
  ingredientList: RecipeIngredientDto[];
  storedList: StoredIngredient[];
  dishList: IngredientDish[];
}

interface ResolveIngredientListResult {
  valuesList: IngredientValues[];
  problemList: string[];
  unknownDishList: string[];
}

const findDishOrigin = (dish: IngredientDish | undefined): OriginResult => {
  if (!dish) {
    return { isDishUnknown: true };
  }

  const { id, name, measure, calories, recipeId } = dish;

  return recipeId === null
    ? { origin: { name, dishId: id, measure, caloriesPerMeasure: calories } }
    : { problem: 'dishId must not be the dish of a recipe' };
};

const findOwnOrigin = (
  name: string | undefined,
  stored: StoredIngredient | undefined,
): OriginResult => {
  const isKept = stored?.dishId === null && (name === undefined || name === stored.name);

  if (isKept) {
    const { measure, caloriesPerMeasure } = stored;

    return { origin: { name: stored.name, dishId: null, measure, caloriesPerMeasure } };
  }

  return name === undefined
    ? { problem: 'name must be sent without dishId' }
    : { origin: { name, dishId: null, measure: null, caloriesPerMeasure: null } };
};

const findUnitProblem = (
  unit: RecipeQuantityUnit | undefined,
  measure: DishMeasure | null,
): string | null =>
  unit === undefined || measure === null || MEASURE_BY_UNIT[unit] === measure
    ? null
    : `unit must fit the measure ${measure} of the dish`;

type IngredientResult =
  | { values: IngredientValues }
  | { problem: string }
  | { isDishUnknown: true };

const resolveIngredient = (
  { name, dishId, quantity, unit }: RecipeIngredientDto,
  stored: StoredIngredient | undefined,
  dishById: ReadonlyMap<string, IngredientDish>,
): IngredientResult => {
  const found =
    dishId === undefined ? findOwnOrigin(name, stored) : findDishOrigin(dishById.get(dishId));

  if (!('origin' in found)) {
    return found;
  }

  const problem = findUnitProblem(unit, found.origin.measure);

  return problem === null
    ? {
        values: {
          ...found.origin,
          id: stored?.id ?? null,
          quantity: quantity ?? null,
          unit: unit ?? null,
        },
      }
    : { problem };
};

export const resolveIngredientList = ({
  ingredientList,
  storedList,
  dishList,
}: ResolveIngredientListInput): ResolveIngredientListResult => {
  const storedById = new Map(storedList.map((stored) => [stored.id, stored]));
  const dishById = new Map(dishList.map((dish) => [dish.id, dish]));
  const resultList = ingredientList.map((ingredient) =>
    resolveIngredient(
      ingredient,
      ingredient.id === undefined ? undefined : storedById.get(ingredient.id),
      dishById,
    ),
  );

  return {
    valuesList: resultList.flatMap((result) => ('values' in result ? [result.values] : [])),
    problemList: resultList.flatMap((result, index) =>
      'problem' in result ? [`ingredientList.${index}.${result.problem}`] : [],
    ),
    unknownDishList: resultList.flatMap((result, index) =>
      'isDishUnknown' in result ? [`ingredientList.${index}.dishId was not found`] : [],
    ),
  };
};

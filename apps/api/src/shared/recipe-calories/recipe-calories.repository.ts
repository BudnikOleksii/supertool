import { and, eq, inArray, sql } from 'drizzle-orm';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import type { RecipeCaloriesIngredient } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';

import type { DatabaseExecutor } from '../../database/database.types';
import type { RecipeYield } from './calculate-stored-calories';

import { generateId } from '../../database/generate-id';
import { dishes } from '../../database/schemas/dishes';
import { recipeIngredients } from '../../database/schemas/recipe-ingredients';
import { recipes } from '../../database/schemas/recipes';
import { users } from '../../database/schemas/users';

export const IS_INGREDIENT_COLUMN = sql<boolean>`exists (select 1 from ${recipeIngredients} where ${eq(recipeIngredients.dishId, dishes.id)})`;

export interface IngredientDish {
  id: string;
  name: string;
  measure: DishMeasure;
  calories: number;
  recipeId: string | null;
  isIngredient: boolean;
}

export interface CaloriesSource {
  userId: string;
  name: string;
  dishId: string | null;
  recipeYield: RecipeYield | null;
  ingredientList: RecipeCaloriesIngredient[];
}

export interface DishValues {
  name: string;
  measure: DishMeasure;
  calories: number;
}

export class RecipeCaloriesRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async lockPerson(userId: string): Promise<void> {
    await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for('no key update');
  }

  async findDishList(userId: string, idList: string[]): Promise<IngredientDish[]> {
    if (idList.length === 0) {
      return [];
    }

    return this.db
      .select({
        id: dishes.id,
        name: dishes.name,
        measure: dishes.measure,
        calories: dishes.calories,
        recipeId: recipes.id,
        isIngredient: IS_INGREDIENT_COLUMN,
      })
      .from(dishes)
      .leftJoin(recipes, eq(recipes.dishId, dishes.id))
      .where(and(eq(dishes.userId, userId), inArray(dishes.id, idList)));
  }

  async findSource(recipeId: string): Promise<CaloriesSource> {
    const rowList = await this.db
      .select({ recipe: recipes, ingredient: recipeIngredients })
      .from(recipes)
      .leftJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
      .where(eq(recipes.id, recipeId));
    const [firstRow] = rowList;

    if (!firstRow) {
      throw new Error('The recipe to calculate was not found');
    }

    const { userId, name, dishId, yieldQuantity, yieldUnit } = firstRow.recipe;

    return {
      userId,
      name,
      dishId,
      recipeYield:
        yieldQuantity === null || yieldUnit === null
          ? null
          : { quantity: Number(yieldQuantity), unit: yieldUnit },
      ingredientList: rowList.flatMap(({ ingredient }) =>
        ingredient === null
          ? []
          : [
              {
                quantity: ingredient.quantity === null ? null : Number(ingredient.quantity),
                measure: ingredient.measure,
                caloriesPerMeasure: ingredient.caloriesPerMeasure,
              },
            ],
      ),
    };
  }

  async saveCalories(
    recipeId: string,
    values: { calories: number | null; dishId: string | null },
  ): Promise<void> {
    await this.db.update(recipes).set(values).where(eq(recipes.id, recipeId));
  }

  async createDish(userId: string, values: DishValues): Promise<string> {
    const id = generateId();
    await this.db.insert(dishes).values({ id, userId, ...values });

    return id;
  }

  async updateDish(id: string, values: Partial<DishValues>): Promise<void> {
    await this.db
      .update(dishes)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(dishes.id, id));
  }

  async renameRecipe(id: string, name: string): Promise<void> {
    await this.db.update(recipes).set({ name, updatedAt: new Date() }).where(eq(recipes.id, id));
  }

  async releaseIngredients(dishId: string): Promise<void> {
    await this.db
      .update(recipeIngredients)
      .set({ dishId: null })
      .where(eq(recipeIngredients.dishId, dishId));
  }

  async updateIngredients(
    dishId: string,
    values: { name: string; caloriesPerMeasure: number },
  ): Promise<string[]> {
    const rowList = await this.db
      .update(recipeIngredients)
      .set(values)
      .where(eq(recipeIngredients.dishId, dishId))
      .returning({ recipeId: recipeIngredients.recipeId });

    return [...new Set(rowList.map(({ recipeId }) => recipeId))];
  }
}

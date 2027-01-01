import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, sql } from 'drizzle-orm';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { MEASURE_BY_UNIT } from '@supertool/config/src/api-limits/recipe';

import type { DatabaseExecutor } from '../../database/database.types';
import type { RecipeYield } from '../../shared/recipe-calories/calculate-stored-calories';
import type { StoredRecipe } from './build-recipe-response';
import type { RecipeSummaryResponseDto } from './dtos/recipe-list-response.dto';
import type { IngredientValues, StoredIngredient } from './resolve-ingredient-list';

import { buildSearchCondition } from '../../database/build-search-condition';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { recipeIngredients } from '../../database/schemas/recipe-ingredients';
import { recipes } from '../../database/schemas/recipes';
import { RecipeCaloriesRepository } from '../../shared/recipe-calories/recipe-calories.repository';

interface FindAllByUserIdInput {
  userId: string;
  page: number;
  limit: number;
  search?: string | undefined;
}

interface FindAllByUserIdResult {
  data: RecipeSummaryResponseDto[];
  total: number;
}

export interface RecipeValues {
  name: string;
  ingredientList: IngredientValues[];
  stepList: string[];
  recipeYield: RecipeYield | null;
}

interface NewRecipeValues extends RecipeValues {
  dishId: string | null;
}

type RecipeChange = { [Key in keyof RecipeValues]?: RecipeValues[Key] | undefined };
type RecipeRow = typeof recipes.$inferSelect;
type IngredientRow = typeof recipeIngredients.$inferSelect;

const NAME_IN_ALPHABETICAL_ORDER = sql`lower(${recipes.name}) collate "uk-x-icu"`;

const buildOwnRecipeCondition = (userId: string, id: string): SQL | undefined =>
  and(eq(recipes.userId, userId), eq(recipes.id, id));

const mapIngredientRow = ({
  id,
  name,
  quantity,
  unit,
  dishId,
  measure,
  caloriesPerMeasure,
}: IngredientRow): StoredIngredient => ({
  id,
  name,
  quantity: quantity === null ? null : Number(quantity),
  unit,
  dishId,
  measure,
  caloriesPerMeasure,
});

const mapYield = ({
  yieldQuantity,
  yieldUnit,
}: Pick<RecipeRow, 'yieldQuantity' | 'yieldUnit'>): RecipeYield | null =>
  yieldQuantity === null || yieldUnit === null
    ? null
    : { quantity: Number(yieldQuantity), unit: yieldUnit };

const buildYieldColumns = (recipeYield: RecipeYield | null) => ({
  yieldQuantity: recipeYield && String(recipeYield.quantity),
  yieldUnit: recipeYield && recipeYield.unit,
});

@Injectable()
export class RecipesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DatabaseExecutor) {}

  async runInTransaction<T>(
    callback: (repository: RecipesRepository, links: RecipeCaloriesRepository) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) =>
      callback(new RecipesRepository(tx), new RecipeCaloriesRepository(tx)),
    );
  }

  async findAllByUserId({
    userId,
    page,
    limit,
    search,
  }: FindAllByUserIdInput): Promise<FindAllByUserIdResult> {
    const condition = and(eq(recipes.userId, userId), buildSearchCondition(recipes.name, search));
    const [rowList, totalList] = await Promise.all([
      this.db
        .select({
          id: recipes.id,
          name: recipes.name,
          calories: recipes.calories,
          yieldUnit: recipes.yieldUnit,
        })
        .from(recipes)
        .where(condition)
        .orderBy(NAME_IN_ALPHABETICAL_ORDER, recipes.id)
        .limit(limit)
        .offset((page - FIRST_PAGE) * limit),
      this.db.select({ total: count() }).from(recipes).where(condition),
    ]);

    return {
      data: rowList.map(({ id, name, calories, yieldUnit }) => ({
        id,
        name,
        calories,
        measure: calories === null || yieldUnit === null ? null : MEASURE_BY_UNIT[yieldUnit],
      })),
      total: totalList[0]?.total ?? 0,
    };
  }

  async findOneByUserIdAndId(userId: string, id: string): Promise<StoredRecipe | null> {
    const rowList = await this.db
      .select({ recipe: recipes, ingredient: recipeIngredients })
      .from(recipes)
      .leftJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
      .where(buildOwnRecipeCondition(userId, id))
      .orderBy(asc(recipeIngredients.position));
    const [firstRow] = rowList;

    if (!firstRow) {
      return null;
    }

    const { name, stepList, dishId, createdAt, updatedAt } = firstRow.recipe;

    return {
      id,
      name,
      ingredientList: rowList.flatMap(({ ingredient }) =>
        ingredient === null ? [] : [mapIngredientRow(ingredient)],
      ),
      stepList,
      recipeYield: mapYield(firstRow.recipe),
      dishId,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    };
  }

  async create(
    userId: string,
    { name, ingredientList, stepList, recipeYield, dishId }: NewRecipeValues,
  ): Promise<string> {
    const id = generateId();
    await this.db
      .insert(recipes)
      .values({ id, userId, name, stepList, dishId, ...buildYieldColumns(recipeYield) });
    await this.insertIngredients(id, ingredientList);

    return id;
  }

  async update(
    id: string,
    { name, ingredientList, stepList, recipeYield }: RecipeChange,
  ): Promise<void> {
    await this.db
      .update(recipes)
      .set({
        updatedAt: new Date(),
        ...(name !== undefined && { name }),
        ...(stepList !== undefined && { stepList }),
        ...(recipeYield !== undefined && { ...buildYieldColumns(recipeYield), calories: null }),
      })
      .where(eq(recipes.id, id));

    if (ingredientList !== undefined) {
      await this.db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id));
      await this.insertIngredients(id, ingredientList);
    }
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const deletedList = await this.db
      .delete(recipes)
      .where(buildOwnRecipeCondition(userId, id))
      .returning({ id: recipes.id });

    return deletedList.length > 0;
  }

  private async insertIngredients(
    recipeId: string,
    ingredientList: IngredientValues[],
  ): Promise<void> {
    if (ingredientList.length === 0) {
      return;
    }

    await this.db.insert(recipeIngredients).values(
      ingredientList.map(
        ({ id, name, quantity, unit, dishId, measure, caloriesPerMeasure }, position) => ({
          id: id ?? generateId(),
          recipeId,
          position,
          name,
          quantity: quantity === null ? null : String(quantity),
          unit,
          dishId,
          measure,
          caloriesPerMeasure,
        }),
      ),
    );
  }
}

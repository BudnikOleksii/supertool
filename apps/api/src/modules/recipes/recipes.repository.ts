import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, sql } from 'drizzle-orm';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';

import type { DatabaseExecutor } from '../../database/database.types';
import type { CreateRecipeDto } from './dtos/create-recipe.dto';
import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';
import type { RecipeSummaryResponseDto } from './dtos/recipe-list-response.dto';
import type { RecipeIngredientResponseDto, RecipeResponseDto } from './dtos/recipe-response.dto';
import type { UpdateRecipeDto } from './dtos/update-recipe.dto';

import { buildSearchCondition } from '../../database/build-search-condition';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { recipeIngredients } from '../../database/schemas/recipe-ingredients';
import { recipes } from '../../database/schemas/recipes';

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

type IngredientRow = typeof recipeIngredients.$inferSelect;

const NAME_IN_ALPHABETICAL_ORDER = sql`lower(${recipes.name}) collate "uk-x-icu"`;

const buildOwnRecipeCondition = (userId: string, id: string): SQL | undefined =>
  and(eq(recipes.userId, userId), eq(recipes.id, id));

const mapIngredientRow = ({
  id,
  name,
  quantity,
  unit,
}: IngredientRow): RecipeIngredientResponseDto => ({
  id,
  name,
  quantity: quantity === null ? null : Number(quantity),
  unit,
});

@Injectable()
export class RecipesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DatabaseExecutor) {}

  async runInTransaction<T>(callback: (repository: RecipesRepository) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => callback(new RecipesRepository(tx)));
  }

  async findAllByUserId({
    userId,
    page,
    limit,
    search,
  }: FindAllByUserIdInput): Promise<FindAllByUserIdResult> {
    const condition = and(eq(recipes.userId, userId), buildSearchCondition(recipes.name, search));
    const [data, totalList] = await Promise.all([
      this.db
        .select({ id: recipes.id, name: recipes.name })
        .from(recipes)
        .where(condition)
        .orderBy(NAME_IN_ALPHABETICAL_ORDER, recipes.id)
        .limit(limit)
        .offset((page - FIRST_PAGE) * limit),
      this.db.select({ total: count() }).from(recipes).where(condition),
    ]);

    return { data, total: totalList[0]?.total ?? 0 };
  }

  async findOneByUserIdAndId(userId: string, id: string): Promise<RecipeResponseDto | null> {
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

    const { name, stepList, createdAt, updatedAt } = firstRow.recipe;

    return {
      id,
      name,
      ingredientList: rowList.flatMap(({ ingredient }) =>
        ingredient === null ? [] : [mapIngredientRow(ingredient)],
      ),
      stepList,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    };
  }

  async lockOne(userId: string, id: string): Promise<boolean> {
    const lockedList = await this.db
      .select({ id: recipes.id })
      .from(recipes)
      .where(buildOwnRecipeCondition(userId, id))
      .for('update');

    return lockedList.length > 0;
  }

  async create(
    userId: string,
    { name, ingredientList, stepList }: CreateRecipeDto,
  ): Promise<RecipeResponseDto> {
    const id = generateId();
    await this.db.insert(recipes).values({ id, userId, name, stepList });
    await this.insertIngredients(id, ingredientList);

    return this.readWritten(userId, id);
  }

  async update(
    userId: string,
    id: string,
    { name, ingredientList, stepList }: UpdateRecipeDto,
  ): Promise<RecipeResponseDto> {
    await this.db
      .update(recipes)
      .set({
        updatedAt: new Date(),
        ...(name !== undefined && { name }),
        ...(stepList !== undefined && { stepList }),
      })
      .where(buildOwnRecipeCondition(userId, id));

    if (ingredientList !== undefined) {
      await this.db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id));
      await this.insertIngredients(id, ingredientList);
    }

    return this.readWritten(userId, id);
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
    ingredientList: RecipeIngredientDto[],
  ): Promise<void> {
    if (ingredientList.length === 0) {
      return;
    }

    await this.db.insert(recipeIngredients).values(
      ingredientList.map(({ name, quantity, unit }, position) => ({
        id: generateId(),
        recipeId,
        position,
        name,
        quantity: quantity === undefined ? null : String(quantity),
        unit: unit ?? null,
      })),
    );
  }

  private async readWritten(userId: string, id: string): Promise<RecipeResponseDto> {
    const recipe = await this.findOneByUserIdAndId(userId, id);

    if (!recipe) {
      throw new Error('The written recipe was not found');
    }

    return recipe;
  }
}

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { RecipeCaloriesRepository } from '../../shared/recipe-calories/recipe-calories.repository';
import type { CreateRecipeDto } from './dtos/create-recipe.dto';
import type { FindRecipesQueryDto } from './dtos/find-recipes-query.dto';
import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';
import type { RecipeListResponseDto } from './dtos/recipe-list-response.dto';
import type { RecipeResponseDto } from './dtos/recipe-response.dto';
import type { RecipeYieldDto } from './dtos/recipe-yield.dto';
import type { UpdateRecipeDto } from './dtos/update-recipe.dto';
import type { IngredientValues, StoredIngredient } from './resolve-ingredient-list';

import { syncRecipeCalories } from '../../shared/recipe-calories/sync-recipe-calories';
import { buildRecipeResponse } from './build-recipe-response';
import { findIngredientProblemList } from './find-ingredient-problem';
import { findOwnDishProblemList } from './find-own-dish-problem-list';
import { findYieldProblem } from './find-yield-problem';
import { RecipesRepository } from './recipes.repository';
import { resolveIngredientList } from './resolve-ingredient-list';

interface RecipeContent {
  ingredientList: readonly unknown[];
  stepList: readonly unknown[];
}

const buildNotFound = (): NotFoundException =>
  new NotFoundException({ code: ErrorCode.NotFound, message: 'Recipe not found' });

const buildConflict = (message: string): ConflictException =>
  new ConflictException({ code: ErrorCode.Conflict, message: [message] });

const buildRefusal = (messageList: string[]): BadRequestException =>
  new BadRequestException({ code: ErrorCode.ValidationError, message: messageList });

interface CheckedValues {
  ingredientList?: RecipeIngredientDto[];
  yield?: RecipeYieldDto | null;
  dishId?: string;
}

const checkValues = ({
  ingredientList = [],
  yield: recipeYield = null,
  dishId,
}: CheckedValues): void => {
  const problemList = [
    ...findIngredientProblemList(ingredientList),
    ...findOwnDishProblemList({ dishId, ingredientList }),
    findYieldProblem(recipeYield),
  ].filter((problem) => problem !== null);

  if (problemList.length > 0) {
    throw buildRefusal(problemList);
  }
};

interface FetchIngredientValuesInput {
  links: RecipeCaloriesRepository;
  userId: string;
  ingredientList: RecipeIngredientDto[];
  storedList: StoredIngredient[];
}

const fetchIngredientValues = async ({
  links,
  userId,
  ingredientList,
  storedList,
}: FetchIngredientValuesInput): Promise<IngredientValues[]> => {
  const dishIdList = ingredientList
    .map(({ dishId }) => dishId)
    .filter((dishId) => dishId !== undefined);
  const { valuesList, problemList, unknownDishList } = resolveIngredientList({
    ingredientList,
    storedList,
    dishList: await links.findDishList(userId, dishIdList),
  });

  if (problemList.length > 0) {
    throw buildRefusal(problemList);
  }

  if (unknownDishList.length > 0) {
    throw new NotFoundException({ code: ErrorCode.NotFound, message: unknownDishList });
  }

  return valuesList;
};

const checkIsDishFree = async (
  links: RecipeCaloriesRepository,
  userId: string,
  dishId: string,
): Promise<void> => {
  const [dish] = await links.findDishList(userId, [dishId]);

  if (!dish) {
    throw new NotFoundException({ code: ErrorCode.NotFound, message: ['dishId was not found'] });
  }

  if (dish.recipeId !== null) {
    throw buildConflict('dishId must not have a recipe');
  }

  if (dish.isIngredient) {
    throw buildConflict('dishId must not be an ingredient');
  }
};

const checkHasContent = ({ ingredientList, stepList }: RecipeContent): void => {
  if (ingredientList.length === 0 && stepList.length === 0) {
    throw buildRefusal(['ingredientList and stepList must not both be empty']);
  }
};

@Injectable()
export class RecipesService {
  constructor(@Inject(RecipesRepository) private readonly repository: RecipesRepository) {}

  async findAll(
    userId: string,
    { page = FIRST_PAGE, limit = DEFAULT_PAGE_SIZE, search }: FindRecipesQueryDto,
  ): Promise<RecipeListResponseDto> {
    const { data, total } = await this.repository.findAllByUserId({ userId, page, limit, search });

    return { data, meta: { page, limit, total } };
  }

  async findOne(userId: string, id: string): Promise<RecipeResponseDto> {
    return this.readRecipe(this.repository, userId, id);
  }

  async create(userId: string, dto: CreateRecipeDto): Promise<RecipeResponseDto> {
    checkHasContent(dto);
    checkValues(dto);
    const { name, stepList, yield: recipeYield = null, dishId = null } = dto;

    return this.repository.runInTransaction(async (repository, links) => {
      await links.lockPerson(userId);

      if (dishId !== null) {
        await checkIsDishFree(links, userId, dishId);
      }

      const ingredientList = await fetchIngredientValues({
        links,
        userId,
        ingredientList: dto.ingredientList,
        storedList: [],
      });
      const id = await repository.create(userId, {
        name,
        ingredientList,
        stepList,
        recipeYield,
        dishId,
      });
      await syncRecipeCalories(links, id);

      return this.readRecipe(repository, userId, id);
    });
  }

  async update(userId: string, id: string, dto: UpdateRecipeDto): Promise<RecipeResponseDto> {
    checkValues(dto);

    return this.repository.runInTransaction(async (repository, links) => {
      await links.lockPerson(userId);
      const stored = await this.readRecipe(repository, userId, id);
      const { name, stepList, yield: recipeYield, ingredientList } = dto;
      checkHasContent({
        ingredientList: ingredientList ?? stored.ingredientList,
        stepList: stepList ?? stored.stepList,
      });
      await repository.update(id, {
        name,
        stepList,
        recipeYield,
        ingredientList:
          ingredientList &&
          (await fetchIngredientValues({
            links,
            userId,
            ingredientList,
            storedList: stored.ingredientList,
          })),
      });
      await syncRecipeCalories(links, id);

      return this.readRecipe(repository, userId, id);
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.repository.runInTransaction(async (repository, links) => {
      await links.lockPerson(userId);

      if (!(await repository.delete(userId, id))) {
        throw buildNotFound();
      }
    });
  }

  private async readRecipe(
    repository: Pick<RecipesRepository, 'findOneByUserIdAndId'>,
    userId: string,
    id: string,
  ): Promise<RecipeResponseDto> {
    const recipe = await repository.findOneByUserIdAndId(userId, id);

    if (!recipe) {
      throw buildNotFound();
    }

    return buildRecipeResponse(recipe);
  }
}

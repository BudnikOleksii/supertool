import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { CreateRecipeDto } from './dtos/create-recipe.dto';
import type { FindRecipesQueryDto } from './dtos/find-recipes-query.dto';
import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';
import type { RecipeListResponseDto } from './dtos/recipe-list-response.dto';
import type { RecipeResponseDto } from './dtos/recipe-response.dto';
import type { UpdateRecipeDto } from './dtos/update-recipe.dto';

import { findIngredientProblemList } from './find-ingredient-problem';
import { RecipesRepository } from './recipes.repository';

interface RecipeContent {
  ingredientList: readonly unknown[];
  stepList: readonly unknown[];
}

const buildNotFound = (): NotFoundException =>
  new NotFoundException({ code: ErrorCode.NotFound, message: 'Recipe not found' });

const buildRefusal = (messageList: string[]): BadRequestException =>
  new BadRequestException({ code: ErrorCode.ValidationError, message: messageList });

const checkIngredientList = (ingredientList: RecipeIngredientDto[]): void => {
  const problemList = findIngredientProblemList(ingredientList);

  if (problemList.length > 0) {
    throw buildRefusal(problemList);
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
    const recipe = await this.repository.findOneByUserIdAndId(userId, id);

    if (!recipe) {
      throw buildNotFound();
    }

    return recipe;
  }

  async create(userId: string, dto: CreateRecipeDto): Promise<RecipeResponseDto> {
    checkHasContent(dto);
    checkIngredientList(dto.ingredientList);

    return this.repository.runInTransaction(async (repository) => repository.create(userId, dto));
  }

  async update(userId: string, id: string, dto: UpdateRecipeDto): Promise<RecipeResponseDto> {
    checkIngredientList(dto.ingredientList ?? []);

    return this.repository.runInTransaction(async (repository) => {
      const isLocked = await repository.lockOne(userId, id);
      const recipe = isLocked ? await repository.findOneByUserIdAndId(userId, id) : null;

      if (!recipe) {
        throw buildNotFound();
      }

      const { ingredientList = recipe.ingredientList, stepList = recipe.stepList } = dto;
      checkHasContent({ ingredientList, stepList });

      return repository.update(userId, id, dto);
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    const isDeleted = await this.repository.delete(userId, id);

    if (!isDeleted) {
      throw buildNotFound();
    }
  }
}

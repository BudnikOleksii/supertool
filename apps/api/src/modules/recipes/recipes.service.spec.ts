import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';

import type { StoredRecipe } from './build-recipe-response';

import { buildRecipeResponse } from './build-recipe-response';
import { RecipesRepository } from './recipes.repository';
import { RecipesService } from './recipes.service';

const VALUES = {
  name: 'Borscht',
  ingredientList: [{ name: 'Beetroot', quantity: 300, unit: 'grams' as const }],
  stepList: ['Chop'],
};
const STORED_RECIPE: StoredRecipe = {
  id: 'recipe-id',
  name: 'Borscht',
  ingredientList: [
    {
      id: 'ingredient-id',
      name: 'Beetroot',
      quantity: 300,
      unit: 'grams',
      dishId: null,
      measure: null,
      caloriesPerMeasure: null,
    },
  ],
  stepList: ['Chop'],
  recipeYield: null,
  dishId: null,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};
const RECIPE = buildRecipeResponse(STORED_RECIPE);
const WRONG_INGREDIENT_LIST = [{ name: 'Beetroot', quantity: 300 }];

const repository = {
  runInTransaction: vi.fn(),
  findAllByUserId: vi.fn(),
  findOneByUserIdAndId: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

const links = {
  lockPerson: vi.fn(),
  findDishList: vi.fn(),
  findSource: vi.fn(),
  saveCalories: vi.fn(),
};

const createService = async (): Promise<RecipesService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [RecipesService, { provide: RecipesRepository, useValue: repository }],
  }).compile();

  return moduleRef.get(RecipesService);
};

beforeEach(() => {
  vi.resetAllMocks();
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository, boundLinks: typeof links) => Promise<unknown>) =>
      callback(repository, links),
  );
  links.findDishList.mockResolvedValue([]);
  links.findSource.mockResolvedValue({
    userId: 'user-id',
    name: 'Borscht',
    dishId: null,
    recipeYield: null,
    ingredientList: [],
  });
});

describe('RecipesService', () => {
  it('reads the first page of the default size without a query', async () => {
    const service = await createService();
    const data = [{ id: 'recipe-id', name: 'Borscht' }];
    repository.findAllByUserId.mockResolvedValue({ data, total: 1 });

    await expect(service.findAll('user-id', {})).resolves.toEqual({
      data,
      meta: { page: FIRST_PAGE, limit: DEFAULT_PAGE_SIZE, total: 1 },
    });
  });

  it('passes the page, the limit and the search text on', async () => {
    const service = await createService();
    repository.findAllByUserId.mockResolvedValue({ data: [], total: 7 });
    const query = { page: 3, limit: 5, search: 'soup' };

    await expect(service.findAll('user-id', query)).resolves.toEqual({
      data: [],
      meta: { page: 3, limit: 5, total: 7 },
    });
    expect(repository.findAllByUserId).toHaveBeenCalledWith({ userId: 'user-id', ...query });
  });

  it('returns the recipe that the repository finds, stores or changes', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(STORED_RECIPE);
    repository.create.mockResolvedValue('recipe-id');

    await expect(service.findOne('user-id', 'recipe-id')).resolves.toEqual(RECIPE);
    await expect(service.create('user-id', VALUES)).resolves.toEqual(RECIPE);
    await expect(service.update('user-id', 'recipe-id', { stepList: [] })).resolves.toEqual(RECIPE);
  });

  it('refuses a wrong quantity and a recipe without content before it writes', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue({
      ...STORED_RECIPE,
      ingredientList: [],
    });

    await expect(
      service.create('user-id', { ...VALUES, ingredientList: WRONG_INGREDIENT_LIST }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create('user-id', { ...VALUES, ingredientList: [], stepList: [] }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.update('user-id', 'recipe-id', { ingredientList: WRONG_INGREDIENT_LIST }),
    ).rejects.toThrow(BadRequestException);
    await expect(service.update('user-id', 'recipe-id', { stepList: [] })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses to read, change or delete a recipe that the repository does not find', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(null);
    repository.delete.mockResolvedValue(false);

    await expect(service.findOne('user-id', 'recipe-id')).rejects.toThrow(NotFoundException);
    await expect(service.update('user-id', 'recipe-id', {})).rejects.toThrow(NotFoundException);
    await expect(service.delete('user-id', 'recipe-id')).rejects.toThrow(NotFoundException);
  });

  it('resolves when the repository has deleted the recipe', async () => {
    const service = await createService();
    repository.delete.mockResolvedValue(true);

    await expect(service.delete('user-id', 'recipe-id')).resolves.toBeUndefined();
  });
});

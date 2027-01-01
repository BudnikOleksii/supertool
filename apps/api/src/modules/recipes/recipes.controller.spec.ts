import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';
import type { CreateRecipeDto } from './dtos/create-recipe.dto';

import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const INPUT_DTO: CreateRecipeDto = {
  name: 'Borscht',
  ingredientList: [{ name: 'Beetroot', quantity: 300, unit: 'grams' }],
  stepList: ['Chop'],
};

const service = {
  findAll: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

const createController = async (): Promise<RecipesController> => {
  const moduleRef = await Test.createTestingModule({
    controllers: [RecipesController],
    providers: [{ provide: RecipesService, useValue: service }],
  }).compile();

  return moduleRef.get(RecipesController);
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('RecipesController', () => {
  it('forwards the session user id, the page and the search to the service', async () => {
    const controller = await createController();
    const expectedResult = { data: [], meta: { page: 2, limit: 50, total: 0 } };
    service.findAll.mockResolvedValue(expectedResult);
    const query = { page: 2, search: 'soup' };

    await expect(controller.findAll(SESSION, query)).resolves.toBe(expectedResult);
    expect(service.findAll).toHaveBeenCalledWith('user-id', query);
  });

  it('forwards the session user id and the recipe id to the service', async () => {
    const controller = await createController();
    const expectedResult = { id: 'recipe-id' };
    service.findOne.mockResolvedValue(expectedResult);

    await expect(controller.findOne(SESSION, 'recipe-id')).resolves.toBe(expectedResult);
    expect(service.findOne).toHaveBeenCalledWith('user-id', 'recipe-id');
  });

  it('forwards the session user id and the body to the service on create', async () => {
    const controller = await createController();
    const expectedResult = { id: 'recipe-id' };
    service.create.mockResolvedValue(expectedResult);

    await expect(controller.create(SESSION, INPUT_DTO)).resolves.toBe(expectedResult);
    expect(service.create).toHaveBeenCalledWith('user-id', INPUT_DTO);
  });

  it('forwards the session user id, the recipe id and the body to the service on update', async () => {
    const controller = await createController();
    const expectedResult = { id: 'recipe-id' };
    service.update.mockResolvedValue(expectedResult);
    const change = { name: 'Green borscht' };

    await expect(controller.update(SESSION, 'recipe-id', change)).resolves.toBe(expectedResult);
    expect(service.update).toHaveBeenCalledWith('user-id', 'recipe-id', change);
  });

  it('forwards the session user id and the recipe id to the service on delete', async () => {
    const controller = await createController();

    await expect(controller.remove(SESSION, 'recipe-id')).resolves.toBeUndefined();
    expect(service.delete).toHaveBeenCalledWith('user-id', 'recipe-id');
  });
});

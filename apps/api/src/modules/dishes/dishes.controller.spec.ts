import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';
import type { CreateDishDto } from './dtos/create-dish.dto';

import { DishesController } from './dishes.controller';
import { DishesService } from './dishes.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const INPUT_DTO: CreateDishDto = { name: 'Borscht', measure: 'portion', calories: 250 };

const service = {
  findAll: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

const createController = async (): Promise<DishesController> => {
  const moduleRef = await Test.createTestingModule({
    controllers: [DishesController],
    providers: [{ provide: DishesService, useValue: service }],
  }).compile();

  return moduleRef.get(DishesController);
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DishesController', () => {
  it('forwards the session user id, the page and the search to the service', async () => {
    const controller = await createController();
    const expectedResult = { data: [], meta: { page: 2, limit: 50, total: 0 } };
    service.findAll.mockResolvedValue(expectedResult);
    const query = { page: 2, search: 'soup' };

    await expect(controller.findAll(SESSION, query)).resolves.toBe(expectedResult);
    expect(service.findAll).toHaveBeenCalledWith('user-id', query);
  });

  it('forwards the session user id and the dish id to the service', async () => {
    const controller = await createController();
    const expectedResult = { id: 'dish-id' };
    service.findOne.mockResolvedValue(expectedResult);

    await expect(controller.findOne(SESSION, 'dish-id')).resolves.toBe(expectedResult);
    expect(service.findOne).toHaveBeenCalledWith('user-id', 'dish-id');
  });

  it('forwards the session user id and the body to the service on create', async () => {
    const controller = await createController();
    const expectedResult = { id: 'dish-id' };
    service.create.mockResolvedValue(expectedResult);

    await expect(controller.create(SESSION, INPUT_DTO)).resolves.toBe(expectedResult);
    expect(service.create).toHaveBeenCalledWith('user-id', INPUT_DTO);
  });

  it('forwards the session user id, the dish id and the body to the service on update', async () => {
    const controller = await createController();
    const expectedResult = { id: 'dish-id' };
    service.update.mockResolvedValue(expectedResult);
    const change = { calories: 300 };

    await expect(controller.update(SESSION, 'dish-id', change)).resolves.toBe(expectedResult);
    expect(service.update).toHaveBeenCalledWith('user-id', 'dish-id', change);
  });

  it('forwards the session user id and the dish id to the service on delete', async () => {
    const controller = await createController();

    await expect(controller.remove(SESSION, 'dish-id')).resolves.toBeUndefined();
    expect(service.delete).toHaveBeenCalledWith('user-id', 'dish-id');
  });
});

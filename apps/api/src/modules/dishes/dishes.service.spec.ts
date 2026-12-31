import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';

import { ENV } from '../../app/env.schema';
import { DishesRepository } from './dishes.repository';
import { DishesService } from './dishes.service';

const DISH = {
  id: 'dish-id',
  name: 'Borscht',
  measure: 'portion',
  calories: 250,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const repository = {
  findAllByUserId: vi.fn(),
  findOneByUserIdAndId: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

const createService = async (): Promise<DishesService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      DishesService,
      { provide: DishesRepository, useValue: repository },
      { provide: ENV, useValue: { APP_TIME_ZONE: 'Europe/Kyiv' } },
    ],
  }).compile();

  return moduleRef.get(DishesService);
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DishesService', () => {
  it('reads the first page of the default size without a query', async () => {
    const service = await createService();
    repository.findAllByUserId.mockResolvedValue({ data: [DISH], total: 1 });

    await expect(service.findAll('user-id', {})).resolves.toEqual({
      data: [DISH],
      meta: { page: FIRST_PAGE, limit: DEFAULT_PAGE_SIZE, total: 1 },
    });
    expect(repository.findAllByUserId).toHaveBeenCalledWith({
      userId: 'user-id',
      page: FIRST_PAGE,
      limit: DEFAULT_PAGE_SIZE,
      search: undefined,
      usePeriod: null,
    });
  });

  it('answers with the page and the limit of the query', async () => {
    const service = await createService();
    repository.findAllByUserId.mockResolvedValue({ data: [], total: 7 });
    const query = { page: 3, limit: 5, search: 'soup' };

    await expect(service.findAll('user-id', query)).resolves.toEqual({
      data: [],
      meta: { page: 3, limit: 5, total: 7 },
    });
    expect(repository.findAllByUserId).toHaveBeenCalledWith({
      userId: 'user-id',
      ...query,
      usePeriod: null,
    });
  });

  it('counts the entries of today and the 30 days before it in the time zone of the API', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-28T22:30:00Z'), toFake: ['Date'] });
    const service = await createService();
    repository.findAllByUserId.mockResolvedValue({ data: [], total: 0 });

    await service.findAll('user-id', { sortBy: 'mostRecorded' });

    expect(repository.findAllByUserId.mock.calls).toMatchObject([
      [{ usePeriod: { dateFrom: '2026-11-29', dateTo: '2026-12-29' } }],
    ]);
  });

  it('returns the dish that the repository finds, stores or changes', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(DISH);
    repository.create.mockResolvedValue(DISH);
    repository.update.mockResolvedValue(DISH);
    const values = { name: 'Borscht', measure: 'portion', calories: 250 } as const;

    await expect(service.findOne('user-id', 'dish-id')).resolves.toBe(DISH);
    await expect(service.create('user-id', values)).resolves.toBe(DISH);
    await expect(service.update('user-id', 'dish-id', { calories: 250 })).resolves.toBe(DISH);
  });

  it('refuses to read, change or delete a dish that the repository does not find', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(null);
    repository.update.mockResolvedValue(null);
    repository.delete.mockResolvedValue(false);

    await expect(service.findOne('user-id', 'dish-id')).rejects.toThrow(NotFoundException);
    await expect(service.update('user-id', 'dish-id', {})).rejects.toThrow(NotFoundException);
    await expect(service.delete('user-id', 'dish-id')).rejects.toThrow(NotFoundException);
  });

  it('resolves when the repository has deleted the dish', async () => {
    const service = await createService();
    repository.delete.mockResolvedValue(true);

    await expect(service.delete('user-id', 'dish-id')).resolves.toBeUndefined();
  });
});

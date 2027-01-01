import type { Mock } from 'vitest';

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { CATEGORY_DELETE_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { UsersService } from '../users/users.service';
import type { TransactionCategoriesRepository } from './transaction-categories.repository';

import { CategoryNameTakenError } from '../../shared/errors/category-name-taken-error';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { TransactionCategoriesService } from './transaction-categories.service';

interface MockRepository {
  createDefaults: ReturnType<typeof vi.fn>;
  findAllByUserId: ReturnType<typeof vi.fn>;
  findByIdScoped: ReturnType<typeof vi.fn>;
  lockByIdScoped: ReturnType<typeof vi.fn>;
  existsByNameTypeAndParent: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  isDescendantOf: ReturnType<typeof vi.fn>;
  hasTransactions: ReturnType<typeof vi.fn>;
  hasRecurringTransactions: ReturnType<typeof vi.fn>;
  hasChildren: ReturnType<typeof vi.fn>;
  hasGrandchildren: ReturnType<typeof vi.fn>;
  reassignTransactions: ReturnType<typeof vi.fn>;
  reassignRecurringTransactions: ReturnType<typeof vi.fn>;
  reassignChildren: ReturnType<typeof vi.fn>;
  deleteScoped: ReturnType<typeof vi.fn>;
}

const buildRepository = ({
  findByIdScoped = vi.fn(),
  ...overrides
}: Partial<MockRepository> = {}): MockRepository => ({
  createDefaults: vi.fn(),
  findAllByUserId: vi.fn(),
  findByIdScoped,
  lockByIdScoped: findByIdScoped,
  existsByNameTypeAndParent: vi.fn().mockResolvedValue(false),
  create: vi.fn(),
  update: vi.fn(),
  isDescendantOf: vi.fn().mockResolvedValue(false),
  hasTransactions: vi.fn().mockResolvedValue(false),
  hasRecurringTransactions: vi.fn().mockResolvedValue(false),
  hasChildren: vi.fn().mockResolvedValue(false),
  hasGrandchildren: vi.fn().mockResolvedValue(false),
  reassignTransactions: vi.fn().mockResolvedValue(undefined),
  reassignRecurringTransactions: vi.fn().mockResolvedValue(undefined),
  reassignChildren: vi.fn().mockResolvedValue(undefined),
  deleteScoped: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

const buildRepositoryOutsideTransaction = (transactionRepository: MockRepository) => ({
  createDefaults: transactionRepository.createDefaults,
  findAllByUserId: transactionRepository.findAllByUserId,
  findByIdScoped: transactionRepository.findByIdScoped,
  runInTransaction: async <T>(callback: (repository: MockRepository) => Promise<T>): Promise<T> =>
    callback(transactionRepository),
  runDeleteTransaction: async <T>(
    callback: (repository: MockRepository) => Promise<T>,
  ): Promise<T> => callback(transactionRepository),
});

const buildService = (
  repository: MockRepository,
  {
    analyticsCache = new AnalyticsCacheService(),
    findDefaultCurrency = vi.fn().mockResolvedValue('UAH'),
  }: { analyticsCache?: AnalyticsCacheService; findDefaultCurrency?: Mock } = {},
): TransactionCategoriesService =>
  new TransactionCategoriesService(
    buildRepositoryOutsideTransaction(repository) as unknown as TransactionCategoriesRepository,
    analyticsCache,
    { findDefaultCurrency } as unknown as UsersService,
  );

const buildCategory = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  name: 'Food',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('TransactionCategoriesService.createDefaults', () => {
  it('delegates to the repository and returns the created counts', async () => {
    const expectedCounts = { topLevelCreated: 18, childrenCreated: 39 };
    const repository = buildRepository({
      createDefaults: vi.fn().mockResolvedValue(expectedCounts),
    });
    const service = buildService(repository);

    await expect(service.createDefaults('user-id')).resolves.toEqual(expectedCounts);
    expect(repository.createDefaults).toHaveBeenCalledWith('user-id');
  });
});

describe('TransactionCategoriesService.create', () => {
  it('rejects a parent whose type differs with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory({ id: 'p1', type: 'income' })),
    });
    const service = buildService(repository);

    await expect(
      service.create('user-id', { name: 'Salary', type: 'expense', parentId: 'p1' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('throws 404 when the parent does not exist', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(undefined),
    });
    const service = buildService(repository);

    await expect(
      service.create('user-id', { name: 'Food', type: 'expense', parentId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a duplicate with 409 before inserting', async () => {
    const repository = buildRepository({
      existsByNameTypeAndParent: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.create('user-id', { name: 'Food', type: 'expense' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('creates a top-level category when no duplicate exists', async () => {
    const expectedCategory = buildCategory();
    const repository = buildRepository({
      create: vi.fn().mockResolvedValue(expectedCategory),
    });
    const service = buildService(repository);

    await expect(service.create('user-id', { name: 'Food', type: 'expense' })).resolves.toEqual(
      expectedCategory,
    );
    expect(repository.create).toHaveBeenCalledWith({
      userId: 'user-id',
      name: 'Food',
      type: 'expense',
      parentId: null,
      monthlyLimit: null,
    });
  });
});

describe('TransactionCategoriesService.update', () => {
  it('rejects an empty patch with 400', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', {})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws 404 when the category is not found or owned by another user', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(undefined),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { name: 'New' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects moving a category under one of its descendants with 409', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'p1', type: 'expense' })),
      isDescendantOf: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: 'p1' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects a parent of a different type with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'p1', type: 'income' })),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: 'p1' })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('moves a category to top level with parentId null', async () => {
    const expectedCategory = buildCategory({ parentId: null });
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory({ id: 'c1', parentId: 'p1' })),
      update: vi.fn().mockResolvedValue(expectedCategory),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: null })).resolves.toEqual(
      expectedCategory,
    );
    expect(repository.update).toHaveBeenCalledWith({
      id: 'c1',
      userId: 'user-id',
      data: { parentId: null },
    });
  });
});

describe('TransactionCategoriesService.update with a monthly limit', () => {
  const monthlyLimit = { amount: '5000.00', currency: 'UAH' };

  it.each([monthlyLimit, null])('clears the analytics cache after %j alone', async (limit) => {
    const analyticsCache = new AnalyticsCacheService();
    const invalidateUser = vi.spyOn(analyticsCache, 'invalidateUser');
    const updatedCategory = buildCategory({ monthlyLimit: limit });
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
      update: vi.fn().mockResolvedValue(updatedCategory),
    });
    const service = buildService(repository, { analyticsCache });

    await expect(service.update('user-id', 'c1', { monthlyLimit: limit })).resolves.toEqual(
      updatedCategory,
    );
    expect(invalidateUser).toHaveBeenCalledExactlyOnceWith('user-id');
  });

  it('answers an unknown category with 404 also when the currency is wrong', async () => {
    const repository = buildRepository({ findByIdScoped: vi.fn().mockResolvedValue(undefined) });
    const service = buildService(repository, {
      findDefaultCurrency: vi.fn().mockResolvedValue(null),
    });

    await expect(service.update('user-id', 'c1', { monthlyLimit })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('TransactionCategoriesService.delete', () => {
  it('hard-deletes a category with no dependents', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
    });
    const service = buildService(repository);

    await expect(service.delete('user-id', 'c1', {})).resolves.toBeUndefined();
    expect(repository.deleteScoped).toHaveBeenCalledWith('c1', 'user-id');
    expect(repository.reassignTransactions).not.toHaveBeenCalled();
    expect(repository.reassignChildren).not.toHaveBeenCalled();
  });

  it('requires a transaction target with 422 when the category has transactions', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
      hasTransactions: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(service.delete('user-id', 'c1', {})).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('requires an explicit children target with 422 when the category has children', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(service.delete('user-id', 'c1', {})).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('reassigns transactions and children then deletes', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target', type: 'expense' })),
      hasTransactions: vi.fn().mockResolvedValue(true),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await service.delete('user-id', 'c1', {
      reassignTransactionsToCategoryId: 'target',
      reassignChildrenToParentId: null,
    });

    expect(repository.reassignTransactions).toHaveBeenCalledWith({
      fromCategoryId: 'c1',
      toCategoryId: 'target',
      userId: 'user-id',
    });
    expect(repository.reassignChildren).toHaveBeenCalledWith({
      fromParentId: 'c1',
      toParentId: null,
      userId: 'user-id',
    });
    expect(repository.deleteScoped).toHaveBeenCalledWith('c1', 'user-id');
  });

  it('rejects a missing transaction reassignment target with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(undefined),
      hasTransactions: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignTransactionsToCategoryId: 'missing' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('rejects a missing children reassignment target with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(undefined),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignChildrenToParentId: 'missing' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('rejects reassigning transactions to a different type with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target', type: 'income' })),
      hasTransactions: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignTransactionsToCategoryId: 'target' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects reassigning children to a different-type parent with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target', type: 'income' })),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignChildrenToParentId: 'target' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

const buildFailingRepository = (error: Error): MockRepository =>
  buildRepository({
    findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
    hasChildren: vi.fn().mockResolvedValue(true),
    reassignChildren: vi.fn().mockRejectedValue(error),
  });

describe('TransactionCategoriesService.delete when the move of the subcategories fails', () => {
  it('answers a name that is taken with 422 and the reason, and does not delete', async () => {
    const repository = buildFailingRepository(new CategoryNameTakenError());

    const deleting = buildService(repository).delete('user-id', 'c1', {
      reassignChildrenToParentId: null,
    });

    await expect(deleting).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(deleting).rejects.toMatchObject({
      response: {
        code: ErrorCode.UnprocessableEntity,
        details: { reason: CATEGORY_DELETE_REFUSAL_REASON.subcategoryNameTaken },
      },
    });
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('passes another error on unchanged', async () => {
    const error = new Error('lost');
    const repository = buildFailingRepository(error);

    await expect(
      buildService(repository).delete('user-id', 'c1', { reassignChildrenToParentId: null }),
    ).rejects.toBe(error);
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });
});

describe('TransactionCategoriesService.delete with recurring transactions', () => {
  it('requires a target with 422 when only recurring transactions use the category', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
      hasRecurringTransactions: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(service.delete('user-id', 'c1', {})).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(repository.hasRecurringTransactions).toHaveBeenCalledWith('c1', 'user-id');
    expect(repository.reassignTransactions).not.toHaveBeenCalled();
    expect(repository.reassignRecurringTransactions).not.toHaveBeenCalled();
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('moves the recurring transactions to the target, then deletes the category', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1', type: 'expense' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target', type: 'expense' })),
      hasRecurringTransactions: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await service.delete('user-id', 'c1', { reassignTransactionsToCategoryId: 'target' });

    expect(repository.reassignRecurringTransactions).toHaveBeenCalledExactlyOnceWith({
      fromCategoryId: 'c1',
      toCategoryId: 'target',
      userId: 'user-id',
    });
    expect(repository.deleteScoped).toHaveBeenCalledExactlyOnceWith('c1', 'user-id');
    expect(repository.reassignRecurringTransactions).toHaveBeenCalledBefore(
      repository.deleteScoped,
    );
  });
});

describe('TransactionCategoriesService: no third level on create and update', () => {
  it('rejects a new category under a subcategory with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory({ id: 'p1', parentId: 'top' })),
    });
    const service = buildService(repository);

    await expect(
      service.create('user-id', { name: 'Bakery', type: 'expense', parentId: 'p1' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects moving a category under a subcategory with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1' }))
        .mockResolvedValueOnce(buildCategory({ id: 'p1', parentId: 'top' })),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: 'p1' })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects moving a category that has children under a parent with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1' }))
        .mockResolvedValueOnce(buildCategory({ id: 'p1' })),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: 'p1' })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('renames a third-level category when its stored parent is sent along', async () => {
    const renamedCategory = buildCategory({ name: 'Rye', parentId: 'p1' });
    const repository = buildRepository({
      findByIdScoped: vi.fn(async (id: string) =>
        id === 'c1'
          ? buildCategory({ id: 'c1', parentId: 'p1' })
          : buildCategory({ id: 'p1', parentId: 'top' }),
      ),
      update: vi.fn().mockResolvedValue(renamedCategory),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { name: 'Rye', parentId: 'p1' })).resolves.toEqual(
      renamedCategory,
    );
  });

  it('moves a category that has children to the top level', async () => {
    const movedCategory = buildCategory();
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory({ parentId: 'top' })),
      hasChildren: vi.fn().mockResolvedValue(true),
      update: vi.fn().mockResolvedValue(movedCategory),
    });
    const service = buildService(repository);

    await expect(service.update('user-id', 'c1', { parentId: null })).resolves.toEqual(
      movedCategory,
    );
  });
});

describe('TransactionCategoriesService: no third level on delete', () => {
  it('rejects moving the children under a subcategory with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target', parentId: 'top' })),
      hasChildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignChildrenToParentId: 'target' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.reassignChildren).not.toHaveBeenCalled();
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('rejects moving children that have children under another category with 422', async () => {
    const repository = buildRepository({
      findByIdScoped: vi
        .fn()
        .mockResolvedValueOnce(buildCategory({ id: 'c1' }))
        .mockResolvedValueOnce(buildCategory({ id: 'target' })),
      hasChildren: vi.fn().mockResolvedValue(true),
      hasGrandchildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await expect(
      service.delete('user-id', 'c1', { reassignChildrenToParentId: 'target' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(repository.reassignChildren).not.toHaveBeenCalled();
    expect(repository.deleteScoped).not.toHaveBeenCalled();
  });

  it('moves children that have children to the top level', async () => {
    const repository = buildRepository({
      findByIdScoped: vi.fn().mockResolvedValue(buildCategory()),
      hasChildren: vi.fn().mockResolvedValue(true),
      hasGrandchildren: vi.fn().mockResolvedValue(true),
    });
    const service = buildService(repository);

    await service.delete('user-id', 'c1', { reassignChildrenToParentId: null });

    expect(repository.reassignChildren).toHaveBeenCalledWith({
      fromParentId: 'c1',
      toParentId: null,
      userId: 'user-id',
    });
    expect(repository.deleteScoped).toHaveBeenCalledWith('c1', 'user-id');
  });
});

describe('TransactionCategoriesService.findOne', () => {
  it('returns the category of the user', async () => {
    const category = buildCategory();
    const repository = buildRepository({ findByIdScoped: vi.fn().mockResolvedValue(category) });

    await expect(buildService(repository).findOne('user-1', 'cat-1')).resolves.toBe(category);
    expect(repository.findByIdScoped).toHaveBeenCalledWith('cat-1', 'user-1');
  });

  it('answers 404 for a category that the user does not have', async () => {
    const repository = buildRepository({ findByIdScoped: vi.fn().mockResolvedValue(undefined) });

    await expect(buildService(repository).findOne('user-1', 'unknown')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

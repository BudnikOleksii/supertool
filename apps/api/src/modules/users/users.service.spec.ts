import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import type { UsersRepository } from './users.repository';

import { UsersService } from './users.service';

const createAnalyticsCache = (): AnalyticsCacheService =>
  ({ invalidateUser: vi.fn() }) as unknown as AnalyticsCacheService;

const buildService = (
  repository: Partial<UsersRepository>,
  analyticsCache = createAnalyticsCache(),
) => new UsersService(repository as unknown as UsersRepository, analyticsCache);

describe('UsersService.findDefaultCurrency', () => {
  it('returns the default currency of the scoped user', async () => {
    const repository = { findByIdScoped: vi.fn().mockResolvedValue({ defaultCurrency: 'UAH' }) };

    await expect(buildService(repository).findDefaultCurrency('user-id')).resolves.toBe('UAH');
    expect(repository.findByIdScoped).toHaveBeenCalledWith('user-id');
  });

  it.each([
    ['has no default currency', { defaultCurrency: null }],
    ['cannot be found', undefined],
  ])('returns null when the user %s', async (_case, user) => {
    const repository = { findByIdScoped: vi.fn().mockResolvedValue(user) };

    await expect(buildService(repository).findDefaultCurrency('user-id')).resolves.toBeNull();
  });
});

describe('UsersService', () => {
  it('returns the scoped user when the repository finds one', async () => {
    const expectedUser = {
      id: 'user-id',
      email: 'a@b.com',
      name: 'Ann',
      role: 'user' as const,
      locale: 'en',
      defaultCurrency: null,
    };
    const repository = { findByIdScoped: vi.fn().mockResolvedValue(expectedUser) };
    const service = buildService(repository);

    await expect(service.getById('user-id')).resolves.toEqual(expectedUser);
    expect(repository.findByIdScoped).toHaveBeenCalledWith('user-id');
  });

  it('throws NotFound when the repository returns nothing', async () => {
    const repository = { findByIdScoped: vi.fn().mockResolvedValue(undefined) };
    const service = buildService(repository);

    await expect(service.getById('missing-id')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deletes the account then invalidates the analytics cache for that user', async () => {
    const repository = { deleteAccountScoped: vi.fn().mockResolvedValue(undefined) };
    const analyticsCache = createAnalyticsCache();
    const service = buildService(repository, analyticsCache);

    await service.deleteAccount('user-id');

    expect(repository.deleteAccountScoped).toHaveBeenCalledWith('user-id');
    expect(analyticsCache.invalidateUser).toHaveBeenCalledWith('user-id');
  });

  it('does not invalidate the cache when the scoped delete rejects', async () => {
    const deleteError = new Error('delete failed');
    const repository = { deleteAccountScoped: vi.fn().mockRejectedValue(deleteError) };
    const analyticsCache = createAnalyticsCache();
    const service = buildService(repository, analyticsCache);

    await expect(service.deleteAccount('user-id')).rejects.toBe(deleteError);
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('passes non-name updates straight through to the repository', async () => {
    const inputPatch = { locale: 'uk', defaultCurrency: 'UAH' };
    const expectedUser = {
      id: 'user-id',
      email: 'a@b.com',
      name: 'Ann',
      firstName: 'Ann',
      lastName: null,
      role: 'user' as const,
      locale: 'uk',
      defaultCurrency: 'UAH',
    };
    const repository = { updateScoped: vi.fn().mockResolvedValue(expectedUser) };
    const service = buildService(repository);

    await expect(service.update('user-id', inputPatch)).resolves.toEqual(expectedUser);
    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', inputPatch);
  });

  it('recomposes name from both parts when first and last name are updated', async () => {
    const inputPatch = { firstName: 'Ann', lastName: 'Smith' };
    const current = { id: 'user-id', firstName: 'Old', lastName: 'Name' };
    const expectedUser = {
      id: 'user-id',
      email: 'a@b.com',
      name: 'Ann Smith',
      firstName: 'Ann',
      lastName: 'Smith',
      role: 'user' as const,
      locale: 'en',
      defaultCurrency: null,
    };
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(current),
      updateScoped: vi.fn().mockResolvedValue(expectedUser),
    };
    const service = buildService(repository);

    await expect(service.update('user-id', inputPatch)).resolves.toEqual(expectedUser);
    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
      firstName: 'Ann',
      lastName: 'Smith',
      name: 'Ann Smith',
    });
  });

  it('merges a partial first-name PATCH over the stored last name before composing', async () => {
    const inputPatch = { firstName: 'Ann' };
    const current = { id: 'user-id', firstName: 'Old', lastName: 'Smith' };
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(current),
      updateScoped: vi.fn().mockResolvedValue({ id: 'user-id', name: 'Ann Smith' }),
    };
    const service = buildService(repository);

    await service.update('user-id', inputPatch);

    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
      firstName: 'Ann',
      name: 'Ann Smith',
    });
  });

  it.each([
    { storedLastName: ' Smith ', expectedName: 'Anna Smith' },
    { storedLastName: '  ', expectedName: 'Anna' },
  ])(
    'composes "$expectedName" from a new first name and the stored last name "$storedLastName"',
    async ({ storedLastName, expectedName }) => {
      const current = { id: 'user-id', firstName: 'Old', lastName: storedLastName };
      const repository = {
        findByIdScoped: vi.fn().mockResolvedValue(current),
        updateScoped: vi.fn().mockResolvedValue({ id: 'user-id', name: expectedName }),
      };
      const service = buildService(repository);

      await service.update('user-id', { firstName: 'Anna' });

      expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
        firstName: 'Anna',
        name: expectedName,
      });
    },
  );

  it('throws NotFound when the scoped update affects no rows', async () => {
    const repository = { updateScoped: vi.fn().mockResolvedValue(undefined) };
    const service = buildService(repository);

    await expect(service.update('missing-id', { locale: 'uk' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws NotFound when recomposing name but the current user is missing', async () => {
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(undefined),
      updateScoped: vi.fn(),
    };
    const service = buildService(repository);

    await expect(service.update('missing-id', { firstName: 'Ghost' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.updateScoped).not.toHaveBeenCalled();
  });
});

describe('UsersService cleared last name', () => {
  it('writes an empty last name as null and composes name from the stored first name', async () => {
    const current = { id: 'user-id', firstName: 'Ann', lastName: 'Smith' };
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(current),
      updateScoped: vi.fn().mockResolvedValue({ id: 'user-id', name: 'Ann' }),
    };
    const service = buildService(repository);

    await service.update('user-id', { lastName: '' });

    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
      lastName: null,
      name: 'Ann',
    });
  });

  it('writes a null last name as null and composes name from the stored first name', async () => {
    const current = { id: 'user-id', firstName: 'Ann', lastName: 'Smith' };
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(current),
      updateScoped: vi.fn().mockResolvedValue({ id: 'user-id', name: 'Ann' }),
    };
    const service = buildService(repository);

    await service.update('user-id', { lastName: null });

    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
      lastName: null,
      name: 'Ann',
    });
  });

  it('writes an empty last name as null when the first name is sent with it', async () => {
    const current = { id: 'user-id', firstName: 'Old', lastName: 'Smith' };
    const repository = {
      findByIdScoped: vi.fn().mockResolvedValue(current),
      updateScoped: vi.fn().mockResolvedValue({ id: 'user-id', name: 'Ann' }),
    };
    const service = buildService(repository);

    await service.update('user-id', { firstName: 'Ann', lastName: '' });

    expect(repository.updateScoped).toHaveBeenCalledWith('user-id', {
      firstName: 'Ann',
      lastName: null,
      name: 'Ann',
    });
  });
});

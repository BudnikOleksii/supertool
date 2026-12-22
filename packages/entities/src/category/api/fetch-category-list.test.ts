import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchCategoryList } from './fetch-category-list';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const CATEGORY_LIST = [{ id: 'category-1' }] as unknown as CategoryResponseDto[];

const createCategoriesApi = (findAll: () => Promise<CategoryResponseDto[]>) =>
  createFakeBackendApi({ categories: { findAll } }).categories;

const rejectWith = (error: Error) => async (): Promise<never> => {
  throw error;
};

describe('fetchCategoryList', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the categories', async () => {
    const categoriesApi = createCategoriesApi(async () => CATEGORY_LIST);

    expect(await fetchCategoryList(categoriesApi, 'uk')).toEqual({
      status: 'success',
      categoryList: CATEGORY_LIST,
    });
  });

  it('reports a failed read instead of an empty list', async () => {
    const categoriesApi = createCategoriesApi(
      rejectWith(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' })),
    );

    expect(await fetchCategoryList(categoriesApi, 'uk')).toEqual({ status: 'error' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in in the locale of the page', async () => {
    const categoriesApi = createCategoriesApi(
      rejectWith(new AppError({ code: ErrorCode.Unauthorized, message: 'No session' })),
    );

    await fetchCategoryList(categoriesApi, 'uk');

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'uk' });
  });

  it('lets an error through that is not an AppError', async () => {
    const error = new TypeError('bug');
    const categoriesApi = createCategoriesApi(rejectWith(error));

    await expect(fetchCategoryList(categoriesApi, 'uk')).rejects.toBe(error);
  });
});

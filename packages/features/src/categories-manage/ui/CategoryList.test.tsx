import type { ComponentProps } from 'react';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { CategoryList } from './CategoryList';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
}));

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  redirect,
}));

const findAll = vi.fn<CategoriesApi['findAll']>();
const renderCategoryList = CategoryList;

const renderList = async (): Promise<void> => {
  const { categories } = createFakeBackendApi({ categories: { findAll } });

  render(
    await renderCategoryList({ categoriesApi: categories, deleteAction: vi.fn(), locale: 'uk' }),
    { wrapper: TestMessages },
  );
};

describe('CategoryList', () => {
  afterEach(() => {
    findAll.mockReset();
    redirect.mockClear();
  });

  it('shows the categories of the user', async () => {
    findAll.mockResolvedValue([buildCategory({ id: 'food', name: 'Food' })]);
    await renderList();

    screen.getByText('Food');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows an error instead of the category list when the categories fail', async () => {
    findAll.mockResolvedValueOnce([buildCategory({ id: 'food', name: 'Food' })]);
    await renderList();
    screen.getByText('Food');
    cleanup();

    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'No answer' }));
    await renderList();

    expect(screen.getByRole('alert').textContent).toBe('readError');
    expect(screen.queryByText('Food')).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('shows an error and not an empty list when the categories cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'No answer' }));
    await renderList();

    expect(screen.getByRole('alert').textContent).toBe('readError');
    expect(screen.queryByText('No categories yet')).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends the user to sign-in when the session has ended', async () => {
    findAll.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'Expired' }));

    await expect(renderList()).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'uk' });
  });
});

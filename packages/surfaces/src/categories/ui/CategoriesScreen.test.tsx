import type { ComponentProps, ReactNode } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { use } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';
import type { DeleteCategoryAction } from '@supertool/features/src/categories-manage/api/create-delete-category-action';
import type * as CategoryListModule from '@supertool/features/src/categories-manage/ui/CategoryList';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { CategoriesScreen } from './CategoriesScreen';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
  redirect: vi.fn(),
}));

// React waits for an async component only on the server: here `use` waits for the content of the real one.
vi.mock('@supertool/features/src/categories-manage/ui/CategoryList', async (importOriginal) => {
  const { CategoryList: renderCategoryList } = await importOriginal<typeof CategoryListModule>();
  const contentByApi = new Map<CategoriesApi, Promise<ReactNode>>();

  return {
    CategoryList: (props: ComponentProps<typeof renderCategoryList>) => {
      const content =
        contentByApi.get(props.categoriesApi) ?? Promise.resolve(renderCategoryList(props));

      contentByApi.set(props.categoriesApi, content);

      return use(content);
    },
  };
});

const findAll = vi.fn<CategoriesApi['findAll']>();
const deleteCategory = vi.fn<DeleteCategoryAction>();

const renderScreen = async (): Promise<void> => {
  const { categories } = createFakeBackendApi({ categories: { findAll } });

  await act(async () => {
    render(
      <CategoriesScreen
        categoriesApi={categories}
        deleteCategoryAction={deleteCategory}
        locale="en"
      />,
      { wrapper: TestMessages },
    );
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoriesScreen', () => {
  it('shows the categories under the title, with a link to a new one', async () => {
    findAll.mockResolvedValue([buildCategory({ id: 'food', name: 'Food' })]);
    await renderScreen();

    screen.getByRole('heading', { name: 'Categories' });
    screen.getByText('Organize your categories.');
    expect(screen.getByRole('link', { name: 'New category' }).getAttribute('href')).toBe(
      '/categories/new',
    );
    await screen.findByText('Food');
  });

  it('deletes a category with the action of its host', async () => {
    findAll.mockResolvedValue([buildCategory({ id: 'food', name: 'Food' })]);
    deleteCategory.mockResolvedValue({ status: 'success' });
    await renderScreen();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm the delete' }),
    );

    await waitFor(() => {
      expect(deleteCategory).toHaveBeenCalledOnce();
    });
    expect(deleteCategory).toHaveBeenCalledWith(expect.objectContaining({ id: 'food' }));
  });
});

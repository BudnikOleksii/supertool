import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { CreateCategoryAction } from '@supertool/features/src/categories-manage/api/create-create-category-action';

import { CategoryNewScreen } from './CategoryNewScreen';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const createCategory = vi.fn<CreateCategoryAction>();

const renderScreen = (categoryListResult: FetchCategoryListResult): void => {
  render(
    <CategoryNewScreen
      categoryListResult={categoryListResult}
      defaultCurrency="UAH"
      createCategoryAction={createCategory}
    />,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoryNewScreen', () => {
  it('shows an empty form under the title, with a link back and the parents of the user', () => {
    renderScreen({
      status: 'success',
      categoryList: [buildCategory({ id: 'food', name: 'Food' })],
    });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Add a category');
    expect(screen.getByRole('link', { name: 'Back to categories' }).getAttribute('href')).toBe(
      '/categories',
    );
    expect(screen.getByLabelText('Name')).toHaveProperty('value', '');
    screen.getByText('Only expenses in UAH count towards this limit.');

    fireEvent.click(screen.getByRole('combobox', { name: 'Select a parent category' }));
    screen.getByRole('option', { name: 'Food' });
  });

  it('saves the category with the action of its host', async () => {
    createCategory.mockResolvedValue({ status: 'success' });
    renderScreen({ status: 'success', categoryList: [] });

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Pets' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create category' }));

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ name: 'Pets' }),
      );
    });
  });

  it('shows an error instead of the form when the categories cannot be read', () => {
    renderScreen({ status: 'error' });

    expect(screen.getByRole('alert').textContent).toBe('The categories cannot be read.');
    expect(screen.queryByLabelText('Name')).toBeNull();
    screen.getByRole('link', { name: 'Back to categories' });
  });
});

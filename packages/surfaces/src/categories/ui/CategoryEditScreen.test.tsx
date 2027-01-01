import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { UpdateCategoryAction } from '@supertool/features/src/categories-manage/api/create-update-category-action';

import { CategoryEditScreen } from './CategoryEditScreen';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const updateCategory = vi.fn<UpdateCategoryAction>();

const FOOD = buildCategory({ id: 'food', name: 'Food' });

const renderScreen = (categoryListResult: FetchCategoryListResult): void => {
  render(
    <CategoryEditScreen
      category={categoryListResult.status === 'success' ? FOOD : undefined}
      categoryListResult={categoryListResult}
      defaultCurrency="UAH"
      updateCategoryAction={updateCategory}
    />,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoryEditScreen', () => {
  it('shows the category in the form under the title, with a link back', () => {
    renderScreen({ status: 'success', categoryList: [FOOD] });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Edit category');
    expect(screen.getByRole('link', { name: 'Back to categories' }).getAttribute('href')).toBe(
      '/categories',
    );
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Food');
    screen.getByText('Only expenses in UAH count towards this limit.');
  });

  it('saves the category with the action of its host', async () => {
    updateCategory.mockResolvedValue({ status: 'success' });
    renderScreen({ status: 'success', categoryList: [FOOD] });

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Meals' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledExactlyOnceWith({
        id: 'food',
        values: expect.objectContaining({ name: 'Meals' }),
      });
    });
  });

  it('shows an error instead of the form when the categories cannot be read', () => {
    renderScreen({ status: 'error' });

    expect(screen.getByRole('alert').textContent).toBe('The categories cannot be read.');
    expect(screen.queryByLabelText('Name')).toBeNull();
    screen.getByRole('link', { name: 'Back to categories' });
  });
});

import type { ComponentProps } from 'react';

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CreateCategoryAction } from '../api/create-create-category-action';
import type { UpdateCategoryAction } from '../api/create-update-category-action';

import { CategoryForm } from './CategoryForm';
import { buildCategory } from './test-support/build-category';
import { renderWithMessages } from './test-support/render-with-messages';

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  useRouter: () => router,
}));

const FOOD = buildCategory({ id: 'food', name: 'Food' });
const CATEGORY_LIST = [FOOD];

const createAction = vi.fn<CreateCategoryAction>();
const updateAction = vi.fn<UpdateCategoryAction>();

const renderCreateForm = (): void => {
  renderWithMessages(<CategoryForm createAction={createAction} categoryList={CATEGORY_LIST} />);
};

const typeName = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value } });
};

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoryForm', () => {
  it('shows a validation error and does not submit when the name is empty', async () => {
    renderCreateForm();
    clickButton('Create category');

    await screen.findByText('Enter a category name.');
    expect(createAction).not.toHaveBeenCalled();
  });

  it('creates the category and opens the list', async () => {
    createAction.mockResolvedValue({ status: 'success' });
    renderCreateForm();
    typeName('Groceries');
    clickButton('Create category');

    await waitFor(() => {
      expect(router.push).toHaveBeenCalledExactlyOnceWith('/categories');
    });
    expect(createAction).toHaveBeenCalledExactlyOnceWith({
      name: 'Groceries',
      type: 'expense',
      parentId: '',
    });
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('saves an existing category with its id', async () => {
    updateAction.mockResolvedValue({ status: 'success' });
    renderWithMessages(
      <CategoryForm updateAction={updateAction} category={FOOD} categoryList={CATEGORY_LIST} />,
    );
    typeName('Meals');
    clickButton('Save changes');

    await waitFor(() => {
      expect(updateAction).toHaveBeenCalledExactlyOnceWith({
        id: 'food',
        values: { name: 'Meals', type: 'expense', parentId: '' },
      });
    });
  });

  it('shows the message of a rejected save and stays on the form', async () => {
    createAction.mockResolvedValue({ status: 'error', code: 'CONFLICT' });
    renderCreateForm();
    typeName('Food');
    clickButton('Create category');

    const alert = await screen.findByText('The name is taken.');
    expect(alert).toBeTruthy();
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Food');
    expect(router.push).not.toHaveBeenCalled();
  });
});

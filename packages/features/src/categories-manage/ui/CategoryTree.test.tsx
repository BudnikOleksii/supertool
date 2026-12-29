import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DeleteCategoryAction } from '../api/create-delete-category-action';

import { CategoryTree } from './CategoryTree';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const CATEGORY_LIST = [
  buildCategory({ id: 'p1', name: 'Bills' }),
  buildCategory({ id: 'c1', name: 'Water', parentId: 'p1' }),
  buildCategory({ id: 'i1', name: 'Salary', type: 'income' }),
];

const BILLS_INDEX = 0;
const SALARY_INDEX = 1;

const deleteAction = vi.fn<DeleteCategoryAction>();

const renderTree = (categoryList = CATEGORY_LIST): void => {
  render(<CategoryTree categoryList={categoryList} deleteAction={deleteAction} />, {
    wrapper: TestMessages,
  });
};

const clickDeleteOf = (index: number): void => {
  const button = screen.getAllByRole('button', { name: 'Delete' })[index];

  if (button === undefined) {
    throw new Error(`No delete button at index ${index}`);
  }

  fireEvent.click(button);
};

describe('CategoryTree', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('shows the top-level categories with their type', () => {
    renderTree();

    screen.getByRole('button', { name: /^Bills\s*Expense$/u });
    screen.getByRole('button', { name: /^Salary\s*Income$/u });
    expect(screen.queryByText('Water')).toBeNull();
  });

  it('makes a heading of level two of every main category', () => {
    renderTree();

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['BillsExpense', 'SalaryIncome']);
  });

  it('shows the subcategories of an opened category', () => {
    renderTree();
    fireEvent.click(screen.getByRole('button', { name: /^Bills\s*Expense$/u }));

    screen.getByText('Water');
  });

  it('says that an opened category has no subcategories', () => {
    renderTree();
    fireEvent.click(screen.getByRole('button', { name: /^Salary\s*Income$/u }));

    screen.getByText('No subcategories');
  });

  it('says that there are no categories yet', () => {
    renderTree([]);

    screen.getByText('No categories yet');
  });

  it('opens the delete dialog when a delete action is clicked', () => {
    renderTree();
    clickDeleteOf(BILLS_INDEX);

    screen.getByText('Delete category');
  });

  it('deletes the category whose button was clicked, after the confirmation', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    renderTree();
    clickDeleteOf(SALARY_INDEX);
    screen.getByText('Delete “Salary”? This action cannot be undone.');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(screen.queryByText('Delete category')).toBeNull();
    });
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({ id: 'i1', reassignment: {} });
  });
});

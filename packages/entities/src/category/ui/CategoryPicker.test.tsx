import type { ReactElement } from 'react';
import type { Mock } from 'vitest';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { CategoryPicker } from './CategoryPicker';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';
const ARIA_LABEL = 'Category';
const MESSAGES = {
  category: {
    picker: {
      placeholder: 'Select a category',
      allCategories: 'All categories',
      allInCategory: 'All {category}',
    },
  },
};

const buildCategory = (
  id: string,
  name: string,
  override: Partial<CategoryResponseDto> = {},
): CategoryResponseDto => ({
  id,
  name,
  type: 'expense',
  parentId: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

const CATEGORY_LIST: CategoryResponseDto[] = [
  buildCategory('food', 'Food'),
  buildCategory('groceries', 'Groceries', { parentId: 'food' }),
  buildCategory('cafe', 'Cafe', { parentId: 'food' }),
  buildCategory('transport', 'Transport'),
  buildCategory('bus', 'Bus', { parentId: 'transport' }),
  buildCategory('salary', 'Salary', { type: 'income' }),
];

interface RenderOptions {
  value?: string;
  showAllOption?: boolean;
  onValueChange?: Mock;
}

const createPicker = ({
  value = '',
  showAllOption = false,
  onValueChange = vi.fn(),
}: RenderOptions): ReactElement => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <CategoryPicker
      categoryList={CATEGORY_LIST}
      transactionType=""
      value={value}
      onValueChange={onValueChange}
      ariaLabel={ARIA_LABEL}
      showAllOption={showAllOption}
    />
  </NextIntlClientProvider>
);

const renderPicker = (options: RenderOptions = {}) => {
  const onValueChange = options.onValueChange ?? vi.fn();
  const { rerender } = render(createPicker({ ...options, onValueChange }));

  return {
    onValueChange,
    changeValue: (value: string): void => {
      rerender(createPicker({ ...options, onValueChange, value }));
    },
  };
};

const getTrigger = (): HTMLElement => screen.getByRole('button', { name: ARIA_LABEL });

const openPicker = (): void => {
  fireEvent.click(getTrigger());
};

describe('CategoryPicker', () => {
  it('shows the placeholder when nothing is selected and no all-option', () => {
    renderPicker({ value: '' });

    expect(getTrigger().textContent).toContain('Select a category');
  });

  it('shows the all-categories label when the all-option is enabled and nothing is selected', () => {
    renderPicker({ value: '', showAllOption: true });

    expect(getTrigger().textContent).toContain('All categories');
  });

  it('selects a leaf main category immediately on click', () => {
    const { onValueChange } = renderPicker();

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Salary' }));

    expect(onValueChange).toHaveBeenCalledWith('salary');
  });

  it('reveals subcategories in a second pane for a parent with children', () => {
    renderPicker();

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));

    expect(screen.getByRole('option', { name: 'Groceries' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Cafe' })).toBeTruthy();
  });

  it('selects a subcategory on click', () => {
    const { onValueChange } = renderPicker();

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    fireEvent.click(screen.getByRole('option', { name: 'Groceries' }));

    expect(onValueChange).toHaveBeenCalledWith('groceries');
  });

  it('selects the parent itself via the option with its name', () => {
    const { onValueChange } = renderPicker();

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Food' })).getByRole('option', { name: 'Food' }),
    );

    expect(onValueChange).toHaveBeenCalledWith('food');
  });

  it('names the parent option after the whole group when all categories can be picked', () => {
    const { onValueChange } = renderPicker({ showAllOption: true });

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    fireEvent.click(screen.getByRole('option', { name: 'All Food' }));

    expect(onValueChange).toHaveBeenCalledWith('food');
  });

  it('shows the selected parent/child path on the trigger', () => {
    renderPicker({ value: 'groceries' });

    expect(getTrigger().textContent).toContain('Food / Groceries');
  });
});

describe('CategoryPicker panel', () => {
  it('opens with the group of the selected category', () => {
    renderPicker({ value: 'groceries' });

    openPicker();

    const subcategoryListbox = screen.getByRole('listbox', { name: 'Food' });
    expect(
      within(subcategoryListbox)
        .getByRole('option', { name: 'Groceries' })
        .getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('opens with the group of the selected category again after another group was visited', () => {
    renderPicker({ value: 'groceries' });

    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Transport' }));
    screen.getByRole('listbox', { name: 'Transport' });

    fireEvent.click(getTrigger());
    openPicker();

    screen.getByRole('listbox', { name: 'Food' });
    expect(screen.queryByRole('listbox', { name: 'Transport' })).toBeNull();
  });

  it('follows the value when it changes while the panel is open', () => {
    const { changeValue } = renderPicker({ value: 'groceries' });

    openPicker();
    changeValue('bus');

    screen.getByRole('listbox', { name: 'Transport' });
    expect(screen.queryByRole('listbox', { name: 'Food' })).toBeNull();

    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    screen.getByRole('listbox', { name: 'Food' });
    changeValue('salary');

    expect(screen.queryByRole('listbox', { name: 'Food' })).toBeNull();
  });

  it('closes on a click outside and stays open on a click inside', () => {
    renderPicker({ value: 'groceries' });

    openPicker();
    fireEvent.mouseDown(screen.getByRole('listbox', { name: 'Food' }));
    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');

    fireEvent.mouseDown(document.body);
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

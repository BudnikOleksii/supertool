import type { ComponentProps, ReactElement } from 'react';
import type { Mock } from 'vitest';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { CategoryPicker } from './CategoryPicker';

const TIMESTAMP = '2025-02-03T00:00:00.000Z';
const ARIA_LABEL = 'Category';
const TYPEAHEAD_PAUSE_MS = 500;
const VIEWPORT_WIDTH = 1024;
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
  monthlyLimit: null,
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

const SHARED_LETTER_CATEGORY_LIST: CategoryResponseDto[] = [
  buildCategory('groceries', 'Groceries'),
  buildCategory('cafe', 'Cafe'),
  buildCategory('clothes', 'Clothes'),
  buildCategory('eating-home', 'Eating home'),
  buildCategory('eating-out', 'Eating out'),
];

interface RenderOptions {
  categoryList?: CategoryResponseDto[];
  value?: string;
  showAllOption?: boolean;
  onValueChange?: Mock;
}

const createPicker = ({
  categoryList = CATEGORY_LIST,
  value = '',
  showAllOption = false,
  onValueChange = vi.fn(),
}: RenderOptions): ReactElement => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <CategoryPicker
      categoryList={categoryList}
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

const getMainOption = (categoryId: string): HTMLElement => {
  const option = screen
    .getByRole('listbox', { name: ARIA_LABEL })
    .querySelector<HTMLElement>(`[data-category-id="${categoryId}"]`);

  if (option === null) {
    throw new Error(`No main option for ${categoryId}`);
  }

  return option;
};

const pressKey = (key: string, modifiers: KeyboardEventInit = {}): boolean =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...modifiers });

afterEach(() => {
  vi.useRealTimers();
});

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

describe('CategoryPicker panel alignment', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { name: 'the left edge of the trigger when it fits', right: 800, align: 'start' },
    { name: 'the right edge of the trigger when it does not fit', right: 1100, align: 'end' },
  ])('aligns with $name', ({ right, align }) => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(VIEWPORT_WIDTH);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ width: right }),
    );
    renderPicker();

    openPicker();

    const panel = screen.getByRole('listbox', { name: ARIA_LABEL }).parentElement;
    expect(panel?.dataset['align']).toBe(align);
  });
});

describe('CategoryPicker typed search', () => {
  it('joins letters typed quickly and starts again after a pause', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    renderPicker({ categoryList: SHARED_LETTER_CATEGORY_LIST, value: 'groceries' });
    openPicker();

    pressKey('c');
    pressKey('l');
    expect(document.activeElement?.textContent).toBe('Clothes');

    vi.advanceTimersByTime(TYPEAHEAD_PAUSE_MS);
    pressKey('g');
    expect(document.activeElement?.textContent).toBe('Groceries');
  });

  it('takes Space as a character while a search runs', () => {
    renderPicker({ categoryList: SHARED_LETTER_CATEGORY_LIST, value: 'groceries' });
    openPicker();

    for (const key of 'eating') {
      pressKey(key);
    }
    expect(document.activeElement?.textContent).toBe('Eating home');

    expect(pressKey(' ')).toBe(false);
    expect(document.activeElement?.textContent).toBe('Eating home');

    pressKey('o');
    expect(document.activeElement?.textContent).toBe('Eating out');
  });

  it('does not select on a Space that no option continues with', () => {
    renderPicker({ categoryList: SHARED_LETTER_CATEGORY_LIST, value: 'groceries' });
    openPicker();

    pressKey('c');

    expect(pressKey(' ')).toBe(false);
    expect(document.activeElement?.textContent).toBe('Cafe');
  });

  it('leaves Space to the browser again after a pause in the search', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    renderPicker({ categoryList: SHARED_LETTER_CATEGORY_LIST, value: 'groceries' });
    openPicker();

    pressKey('c');
    vi.advanceTimersByTime(TYPEAHEAD_PAUSE_MS);

    expect(pressKey(' ')).toBe(true);
  });
});

describe('CategoryPicker keyboard', () => {
  it.each([
    { name: 'ArrowDown moves to the next option', key: 'ArrowDown', from: 'food', to: 'transport' },
    { name: 'ArrowDown wraps to the first option', key: 'ArrowDown', from: 'salary', to: 'food' },
    {
      name: 'ArrowUp moves to the previous option',
      key: 'ArrowUp',
      from: 'salary',
      to: 'transport',
    },
    { name: 'ArrowUp wraps to the last option', key: 'ArrowUp', from: 'food', to: 'salary' },
    { name: 'Home moves to the first option', key: 'Home', from: 'salary', to: 'food' },
    { name: 'End moves to the last option', key: 'End', from: 'food', to: 'salary' },
    { name: 'a letter moves to its option', key: 't', from: 'food', to: 'transport' },
  ])('$name in the main list', ({ key, from, to }) => {
    renderPicker();
    openPicker();
    getMainOption(from).focus();

    pressKey(key);

    expect(document.activeElement).toBe(getMainOption(to));
  });

  it.each(['ArrowDown', 't'])('shows the group of the option that %s moves to', (key) => {
    renderPicker({ value: 'food' });
    openPicker();
    getMainOption('food').focus();

    pressKey(key);

    expect(document.activeElement).toBe(getMainOption('transport'));
    screen.getByRole('listbox', { name: 'Transport' });
  });

  it.each(['End', 's'])('hides the second list when %s moves to a leaf category', (key) => {
    renderPicker({ value: 'food' });
    openPicker();
    getMainOption('food').focus();

    pressKey(key);

    expect(document.activeElement).toBe(getMainOption('salary'));
    expect(screen.queryByRole('listbox', { name: 'Food' })).toBeNull();
  });

  it('keeps Home, End, the arrows and typing inside the list of subcategories', () => {
    renderPicker({ value: 'groceries' });
    openPicker();
    expect(document.activeElement?.textContent).toBe('Groceries');

    const visitedNameList = ['End', 'ArrowDown', 'ArrowUp', 'Home', 'g'].map((key) => {
      pressKey(key);

      return document.activeElement?.textContent;
    });

    expect(visitedNameList).toEqual(['Cafe', 'Food', 'Cafe', 'Food', 'Groceries']);
    screen.getByRole('listbox', { name: 'Food' });
  });

  it('moves between the lists with ArrowRight and ArrowLeft', () => {
    renderPicker({ value: 'groceries' });
    openPicker();

    pressKey('ArrowLeft');
    expect(document.activeElement).toBe(getMainOption('food'));

    pressKey('ArrowRight');
    const [firstOption] = within(screen.getByRole('listbox', { name: 'Food' })).getAllByRole(
      'option',
    );
    expect(document.activeElement).toBe(firstOption);
  });

  it('leaves key combinations and a Space outside a search to the browser', () => {
    renderPicker({ value: 'groceries' });
    openPicker();
    const option = document.activeElement;

    expect(pressKey('c', { ctrlKey: true })).toBe(true);
    expect(pressKey('ArrowLeft', { altKey: true })).toBe(true);
    expect(pressKey(' ')).toBe(true);
    expect(document.activeElement).toBe(option);
  });

  it('closes on Escape, keeps the value and returns the focus to the trigger', () => {
    const { onValueChange } = renderPicker({ value: 'groceries' });
    openPicker();

    pressKey('Escape');

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(getTrigger());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    ['the selected option', 'groceries', 'Groceries'],
    ['the first option when nothing is selected', '', 'Food'],
  ])('opens on ArrowDown on the closed trigger and focuses %s', (_name, value, focusedName) => {
    const { onValueChange } = renderPicker({ value });
    getTrigger().focus();

    expect(pressKey('ArrowDown')).toBe(false);

    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent).toBe(focusedName);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('goes back into the open panel on ArrowDown on the trigger', () => {
    renderPicker({ value: 'groceries' });
    openPicker();
    getTrigger().focus();

    pressKey('ArrowDown');

    expect(document.activeElement?.textContent).toBe('Groceries');
  });
});

const renderFormField = (props: Partial<ComponentProps<typeof CategoryPicker>> = {}): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <CategoryPicker
        categoryList={CATEGORY_LIST}
        transactionType=""
        value=""
        onValueChange={vi.fn()}
        ariaLabel={ARIA_LABEL}
        isFormField
        {...props}
      />
    </NextIntlClientProvider>,
  );
};

describe('CategoryPicker as a field of a form', () => {
  it('gives its trigger to the ref, and a focus through it leaves the list closed', () => {
    const ref = createRef<HTMLButtonElement>();
    renderFormField({ ref });

    act(() => {
      ref.current?.focus();
    });

    const trigger = screen.getByRole('combobox');
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it.each([
    ['the chosen category', 'groceries', 'Category, Food / Groceries'],
    ['the placeholder', '', 'Category, Select a category'],
  ])('says the name of the field and %s', (_name, value, expectedName) => {
    renderFormField({ value });

    screen.getByRole('combobox', { name: expectedName });
  });

  it('points to the main list, named without the value, only while it is open', () => {
    renderFormField({ value: 'groceries' });
    const trigger = screen.getByRole('combobox');
    expect(trigger.hasAttribute('aria-controls')).toBe(false);

    fireEvent.click(trigger);

    const mainList = screen.getByRole('listbox', { name: ARIA_LABEL });
    expect(mainList.id).not.toBe('');
    expect(trigger.getAttribute('aria-controls')).toBe(mainList.id);
  });

  it('is invalid and described by the element with the error id', () => {
    renderFormField({ error: true, errorId: 'category-error' });

    const trigger = screen.getByRole('combobox');
    expect(trigger.getAttribute('aria-invalid')).toBe('true');
    expect(trigger.getAttribute('aria-describedby')).toBe('category-error');
  });

  it('is a valid field without an error id', () => {
    renderFormField();

    const trigger = screen.getByRole('combobox');
    expect(trigger.hasAttribute('aria-invalid')).toBe(false);
    expect(trigger.hasAttribute('aria-describedby')).toBe(false);
  });

  it.each([
    ['an error', { error: true }],
    ['an error and an error id', { error: true, errorId: 'category-error' }],
  ])('stays a button named after the label outside a form with %s', (_name, props) => {
    renderFormField({ ...props, isFormField: false, value: 'groceries' });

    const trigger = screen.getByRole('button', { name: ARIA_LABEL });
    expect(trigger.hasAttribute('aria-invalid')).toBe(false);
    expect(trigger.hasAttribute('aria-describedby')).toBe(false);

    fireEvent.click(trigger);
    expect(trigger.hasAttribute('aria-controls')).toBe(false);
  });
});

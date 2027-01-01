import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { CreateCategoryAction } from '../api/create-create-category-action';
import type { UpdateCategoryAction } from '../api/create-update-category-action';

import { CategoryForm } from './CategoryForm';
import { buildCategory } from './test-support/build-category';
import { TestMessages } from './test-support/TestMessages';

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  useRouter: () => router,
}));

const LABEL = 'Monthly limit';
const NO_PARENT = 'Select a parent category';
const UAH_HELP = 'Only expenses in UAH count towards this limit.';
const USD_HELP = 'Only expenses in USD count towards this limit.';
const OTHER_CURRENCY_NOTICE = 'The saved limit is in UAH. A changed amount will be saved in USD.';
const SETTINGS_TEXT = 'To set a limit, choose a default currency in the settings.';
const WARNING =
  'The monthly limit of this category will be removed when you save: a subcategory cannot have a limit.';
const AMOUNT_ERROR = 'Enter a correct amount.';

const FOOD = buildCategory({ id: 'food', name: 'Food' });
const PETS = buildCategory({
  id: 'pets',
  name: 'Pets',
  monthlyLimit: { amount: '5000.00', currency: 'UAH' },
});
const CAFE = buildCategory({ id: 'cafe', name: 'Cafe', parentId: 'food' });
const PLAIN = buildCategory({ id: 'plain', name: 'Plain' });
const CATEGORY_LIST = [FOOD, PETS, CAFE, PLAIN];

const createAction = vi.fn<CreateCategoryAction>();
const updateAction = vi.fn<UpdateCategoryAction>();

const renderCreateForm = (defaultCurrency: string | null = 'UAH'): void => {
  render(
    <CategoryForm
      createAction={createAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={defaultCurrency}
    />,
    { wrapper: TestMessages },
  );
};

const renderEditForm = (
  category: CategoryResponseDto,
  defaultCurrency: string | null = 'UAH',
): void => {
  render(
    <CategoryForm
      updateAction={updateAction}
      category={category}
      categoryList={CATEGORY_LIST}
      defaultCurrency={defaultCurrency}
    />,
    { wrapper: TestMessages },
  );
};

const getLimitField = (): HTMLElement => screen.getByLabelText(LABEL);

const getLimitText = (): unknown => Reflect.get(getLimitField(), 'value');

const getDescription = (): string =>
  (getLimitField().getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.querySelector(`[id="${id}"]`)?.textContent ?? `no element ${id}`)
    .join(' | ');

const typeLimit = (value: string): void => {
  fireEvent.change(getLimitField(), { target: { value } });
};

const typeName = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value } });
};

const chooseOption = (triggerName: string, optionName: string): void => {
  fireEvent.click(screen.getByRole('combobox', { name: triggerName }));
  const option = screen.getByRole('option', { name: optionName });
  fireEvent.pointerDown(option);
  fireEvent.click(option);
};

const save = (name: 'Create category' | 'Save changes'): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const create = async (): Promise<unknown[]> => {
  save('Create category');
  await waitFor(() => {
    expect(createAction).toHaveBeenCalledOnce();
  });

  return createAction.mock.calls.flat();
};

const update = async (): Promise<unknown[]> => {
  save('Save changes');
  await waitFor(() => {
    expect(updateAction).toHaveBeenCalledOnce();
  });

  return updateAction.mock.calls.flat();
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  createAction.mockResolvedValue({ status: 'success' });
  updateAction.mockResolvedValue({ status: 'success' });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoryForm: the monthly limit', () => {
  it('is empty for a new category and names the counted currency', () => {
    renderCreateForm();

    expect(getLimitText()).toBe('');
    expect(getDescription()).toBe(UAH_HELP);
    screen.getByText('UAH');
  });

  it('shows the stored amount', () => {
    renderEditForm(PETS);

    expect(getLimitText()).toBe('5000.00');
    expect(getDescription()).toBe(UAH_HELP);
  });

  it('is sent in the default currency with a new category', async () => {
    renderCreateForm();
    typeName('Trips');
    typeLimit('1200,5');

    expect(await create()).toStrictEqual([
      {
        name: 'Trips',
        type: 'expense',
        parentId: '',
        monthlyLimit: { amount: '1200.50', currency: 'UAH' },
      },
    ]);
  });

  it('does not stop a save when it is empty', async () => {
    renderCreateForm();
    typeName('Trips');

    expect(await create()).toStrictEqual([{ name: 'Trips', type: 'expense', parentId: '' }]);
  });

  it('is removed when the field was cleared', async () => {
    renderEditForm(PETS);
    typeLimit('');

    expect(await update()).toStrictEqual([
      { id: 'pets', values: { name: 'Pets', type: 'expense', parentId: '', monthlyLimit: null } },
    ]);
  });

  it('is not sent when the same amount is written in another way', async () => {
    renderEditForm(PETS);
    typeLimit('5000');

    expect(await update()).toStrictEqual([
      { id: 'pets', values: { name: 'Pets', type: 'expense', parentId: '' } },
    ]);
  });
});

describe('CategoryForm: a wrong monthly limit', () => {
  it.each(['0', '-1', '1.234', '1000000000000'])(
    'explains "%s" at the field and sends nothing',
    async (text) => {
      renderCreateForm();
      typeName('Trips');
      typeLimit(text);
      save('Create category');

      await screen.findByText(AMOUNT_ERROR);
      expect(getDescription()).toBe(`${UAH_HELP} | ${AMOUNT_ERROR}`);
      expect(getLimitField().getAttribute('aria-invalid')).toBe('true');
      expect(getLimitText()).toBe(text);
      expect(createAction).not.toHaveBeenCalled();
    },
  );

  it('does not stop the save of a subcategory', async () => {
    renderCreateForm();
    typeName('Trips');
    typeLimit('abc');
    chooseOption(NO_PARENT, 'Food');

    expect(await create()).toStrictEqual([{ name: 'Trips', type: 'expense', parentId: 'food' }]);
  });

  it('keeps the focus during the press on the save button', () => {
    renderCreateForm();

    const isDefaultAllowed = fireEvent.mouseDown(
      screen.getByRole('button', { name: 'Create category' }),
    );

    expect(isDefaultAllowed).toBe(false);
  });
});

describe('CategoryForm: a category that cannot have a limit', () => {
  it('has no field for income, and the value comes back with an expense', async () => {
    renderCreateForm();
    typeName('Trips');
    typeLimit('5000');

    chooseOption('Type', 'Income');
    expect(screen.queryByLabelText(LABEL)).toBeNull();

    chooseOption('Type', 'Expense');
    expect(getLimitText()).toBe('5000');

    chooseOption('Type', 'Income');
    expect(await create()).toStrictEqual([{ name: 'Trips', type: 'income', parentId: '' }]);
  });

  it('has no field and no warning under a parent when no limit is stored', () => {
    renderEditForm(PLAIN);
    typeLimit('70');
    chooseOption(NO_PARENT, 'Food');

    expect(screen.queryByLabelText(LABEL)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();

    chooseOption('Food', 'Food');
    expect(getLimitText()).toBe('70');
  });

  it('warns that a parent removes the stored limit until the parent is removed', async () => {
    renderEditForm(PETS);
    expect(screen.queryByRole('alert')).toBeNull();

    chooseOption(NO_PARENT, 'Food');
    expect(screen.getByRole('alert').textContent).toBe(WARNING);
    expect(screen.queryByLabelText(LABEL)).toBeNull();

    chooseOption('Food', 'Food');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(getLimitText()).toBe('5000.00');

    chooseOption(NO_PARENT, 'Food');
    expect(await update()).toStrictEqual([
      { id: 'pets', values: { name: 'Pets', type: 'expense', parentId: 'food' } },
    ]);
  });

  it('moves a subcategory to the top level and sets its limit in one save', async () => {
    renderEditForm(CAFE);
    expect(screen.queryByLabelText(LABEL)).toBeNull();

    chooseOption('Food', 'Food');
    expect(getLimitText()).toBe('');
    typeLimit('5000');

    expect(await update()).toStrictEqual([
      {
        id: 'cafe',
        values: {
          name: 'Cafe',
          type: 'expense',
          parentId: '',
          monthlyLimit: { amount: '5000.00', currency: 'UAH' },
        },
      },
    ]);
  });
});

describe('CategoryForm: a limit in another currency', () => {
  it('names the stored currency until the amount changes', () => {
    renderEditForm(PETS, 'USD');
    expect(getLimitText()).toBe('5000.00');
    expect(getDescription()).toBe(`${UAH_HELP} | ${OTHER_CURRENCY_NOTICE}`);
    screen.getByText('UAH');

    typeLimit('6000');
    expect(getDescription()).toBe(`${USD_HELP} | ${OTHER_CURRENCY_NOTICE}`);
    screen.getByText('USD');

    typeLimit('5000');
    expect(getDescription()).toBe(`${UAH_HELP} | ${OTHER_CURRENCY_NOTICE}`);
  });

  it('is saved in the default currency when its amount changes', async () => {
    renderEditForm(PETS, 'USD');
    typeLimit('6000');

    expect(await update()).toMatchObject([
      { values: { monthlyLimit: { amount: '6000.00', currency: 'USD' } } },
    ]);
  });

  it('keeps the limit when only the name changes', async () => {
    renderEditForm(PETS, 'USD');
    typeName('Animals');

    expect(await update()).toStrictEqual([
      { id: 'pets', values: { name: 'Animals', type: 'expense', parentId: '' } },
    ]);
  });
});

describe('CategoryForm: no default currency', () => {
  it('has a disabled field with a text about the settings, and creates a category', async () => {
    renderCreateForm(null);
    expect(getLimitField()).toHaveProperty('disabled', true);
    expect(getDescription()).toBe(SETTINGS_TEXT);
    typeName('Trips');

    expect(await create()).toStrictEqual([{ name: 'Trips', type: 'expense', parentId: '' }]);
  });

  it('treats an unknown currency as none', () => {
    renderCreateForm('ABC');

    expect(getLimitField()).toHaveProperty('disabled', true);
    expect(getDescription()).toBe(SETTINGS_TEXT);
  });

  it('shows a stored limit with its currency and keeps it', async () => {
    renderEditForm(PETS, null);
    expect(getLimitField()).toHaveProperty('disabled', true);
    expect(getLimitText()).toBe('5000.00');
    expect(getDescription()).toBe(`${UAH_HELP} | ${SETTINGS_TEXT}`);
    typeName('Animals');

    expect(await update()).toStrictEqual([
      { id: 'pets', values: { name: 'Animals', type: 'expense', parentId: '' } },
    ]);
  });
});

describe('CategoryForm: a default currency that has changed', () => {
  it('shows the message, keeps the typed values and stays on the form', async () => {
    createAction.mockResolvedValue({ status: 'error', code: 'LIMIT_CURRENCY_NOT_DEFAULT' });
    renderCreateForm();
    typeName('Trips');
    typeLimit('5000');
    await act(async () => {
      await create();
    });

    await screen.findByText('The currency has changed. Reload the page.');
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Trips');
    expect(getLimitText()).toBe('5000');
    expect(router.push).not.toHaveBeenCalled();
  });
});

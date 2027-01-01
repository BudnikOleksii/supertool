import type { RenderResult } from '@testing-library/react';
import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import type {
  CategoryResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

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

const FOOD = buildCategory({ id: 'food', name: 'Food' });
const CAFE = buildCategory({ id: 'cafe', name: 'Cafe', parentId: 'food' });
const TERRACE = buildCategory({ id: 'terrace', name: 'Terrace', parentId: 'cafe' });
const PETS = buildCategory({ id: 'pets', name: 'Pets' });
const CATEGORY_LIST = [FOOD, CAFE, TERRACE, PETS];

const createAction = vi.fn<CreateCategoryAction>();
const updateAction = vi.fn<UpdateCategoryAction>();

const renderCreateForm = (categoryList = CATEGORY_LIST): RenderResult =>
  render(
    <CategoryForm createAction={createAction} categoryList={categoryList} defaultCurrency="UAH" />,
    { wrapper: TestMessages },
  );

const renderEditForm = (category: CategoryResponseDto): void => {
  render(
    <CategoryForm
      updateAction={updateAction}
      category={category}
      categoryList={CATEGORY_LIST}
      defaultCurrency="UAH"
    />,
    { wrapper: TestMessages },
  );
};

const openParentList = (triggerName: string): void => {
  fireEvent.click(screen.getByRole('combobox', { name: triggerName }));
};

const getOptionTextList = (): (string | null)[] =>
  screen.queryAllByRole('option').map((option) => option.textContent);

const chooseOption = (triggerName: string, optionName: string): void => {
  fireEvent.click(screen.getByRole('combobox', { name: triggerName }));
  const option = screen.getByRole('option', { name: optionName });
  fireEvent.pointerDown(option);
  fireEvent.click(option);
};

const typeName = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value } });
};

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const waitForSubmitButton = async ({
  isDisabled,
  name = 'Create category',
}: {
  isDisabled: boolean;
  name?: string;
}): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name })).toHaveProperty('disabled', isDisabled);
  });
};

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map(({ textContent }) => textContent);

const submitAndWaitForMessage = async (text: string): Promise<void> => {
  clickButton('Create category');
  await screen.findByText(text);
  await waitForSubmitButton({ isDisabled: false });
  expect(getAlertTextList()).toEqual([text]);
};

const submitAndHoldRequest = async (): Promise<(answer: ActionState) => Promise<void>> => {
  const request = prepareDeferred<ActionState>();
  const answerRequest = async (answer: ActionState): Promise<void> => {
    await act(async () => {
      request.resolve(answer);
      await request.promise;
    });
  };
  onTestFinished(async () => {
    await answerRequest({ status: 'success' });
  });
  createAction.mockReturnValueOnce(request.promise);
  clickButton('Create category');
  await waitForSubmitButton({ isDisabled: true });

  return answerRequest;
};

afterEach(() => {
  vi.resetAllMocks();
});

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
});

describe('CategoryForm', () => {
  it('renders the name field and the create submit button', () => {
    renderCreateForm();

    screen.getByLabelText('Name');
    screen.getByRole('button', { name: 'Create category' });
  });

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
    renderEditForm(FOOD);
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

describe('CategoryForm: name limit', () => {
  it('rejects a name that is longer than the API allows, before it is sent', async () => {
    renderCreateForm();
    typeName(`${'a'.repeat(NAME_MAX_LENGTH)}a`);
    clickButton('Create category');

    await screen.findByText('Use at most 100 characters.');
    expect(createAction).not.toHaveBeenCalled();
  });
});

describe('CategoryForm: two category levels', () => {
  it('does not offer subcategories as parents', () => {
    renderCreateForm();
    openParentList('Select a parent category');

    expect(getOptionTextList()).toEqual(['Food', 'Pets']);
  });

  it('offers no parent to a category that has subcategories, and says why', () => {
    renderEditForm(FOOD);
    openParentList('Select a parent category');

    expect(getOptionTextList()).toEqual([]);
    screen.getByText('A category with subcategories cannot move.');
  });

  it('saves a new name of an existing third-level category with its stored parent', async () => {
    updateAction.mockResolvedValue({ status: 'success' });
    renderEditForm(TERRACE);
    screen.getByRole('combobox', { name: 'Cafe' });
    typeName('Garden');
    clickButton('Save changes');

    await waitFor(() => {
      expect(updateAction).toHaveBeenCalledExactlyOnceWith({
        id: 'terrace',
        values: { name: 'Garden', type: 'expense', parentId: 'cafe' },
      });
    });
  });

  it('shows a message about the parent when the server rejects it', async () => {
    createAction.mockResolvedValue({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    renderCreateForm();
    typeName('Bakery');
    clickButton('Create category');

    await screen.findByText('This parent cannot be used.');
    expect(router.push).not.toHaveBeenCalled();
  });
});

const expectSentParent = async (type: TransactionType, parentId: string): Promise<void> => {
  clickButton('Create category');
  await waitFor(() => {
    expect(createAction).toHaveBeenCalledExactlyOnceWith({ name: 'Bonus', type, parentId });
  });
};

describe('CategoryForm: a chosen parent', () => {
  const SALARY = buildCategory({ id: 'salary', name: 'Salary', type: 'income' });

  const CATEGORY_WITH_INCOME_LIST = [...CATEGORY_LIST, SALARY];

  const renderFormWithFood = (): RenderResult => {
    createAction.mockResolvedValue({ status: 'success' });
    const view = renderCreateForm(CATEGORY_WITH_INCOME_LIST);
    typeName('Bonus');
    chooseOption('Select a parent category', 'Food');
    screen.getByRole('combobox', { name: 'Food' });

    return view;
  };

  const dropFoodFromList = ({ rerender }: RenderResult): void => {
    rerender(
      <CategoryForm
        createAction={createAction}
        categoryList={CATEGORY_WITH_INCOME_LIST.filter(({ id }) => id !== FOOD.id)}
        defaultCurrency="UAH"
      />,
    );
    screen.getByRole('combobox', { name: 'Unknown category' });
  };

  it('is removed by a change of the type, and the form can be saved', async () => {
    renderFormWithFood();

    chooseOption('Type', 'Income');

    screen.getByRole('combobox', { name: 'Select a parent category' });
    expect(screen.queryByRole('combobox', { name: 'Unknown category' })).toBeNull();
    await expectSentParent('income', '');
  });

  it('does not come back with the old type', async () => {
    renderFormWithFood();

    chooseOption('Type', 'Income');
    chooseOption('Type', 'Expense');

    screen.getByRole('combobox', { name: 'Select a parent category' });
    await expectSentParent('expense', '');
  });

  it('stays when the chosen type is chosen again', async () => {
    renderFormWithFood();

    chooseOption('Type', 'Expense');

    screen.getByRole('combobox', { name: 'Food' });
    await expectSentParent('expense', 'food');
  });

  it('is shown as unknown when it leaves the list, and is still sent', async () => {
    dropFoodFromList(renderFormWithFood());

    expect(screen.queryByRole('combobox', { name: 'Select a parent category' })).toBeNull();
    await expectSentParent('expense', 'food');
  });

  it('is removed by a change of the type also after it left the list', async () => {
    dropFoodFromList(renderFormWithFood());

    chooseOption('Type', 'Income');

    screen.getByRole('combobox', { name: 'Select a parent category' });
    await expectSentParent('income', '');
  });
});

describe('CategoryForm: a new submit after a failed one', () => {
  it('removes the message of a failed request while the next request runs', async () => {
    createAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
    renderCreateForm();
    typeName('Food');
    await submitAndWaitForMessage('The name is taken.');

    await submitAndHoldRequest();

    expect(getAlertTextList()).toEqual([]);
  });

  it('replaces the message of a failed request with the error of a field', async () => {
    createAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
    renderCreateForm();
    typeName('Food');
    await submitAndWaitForMessage('The name is taken.');
    typeName('');
    await screen.findByText('Enter a category name.');
    screen.getByText('The name is taken.');

    clickButton('Create category');

    await waitFor(() => {
      expect(getAlertTextList()).toEqual(['Enter a category name.']);
    });
    expect(createAction).toHaveBeenCalledOnce();
  });

  it.each([
    ['another', 'UNPROCESSABLE_ENTITY', 'This parent cannot be used.'],
    ['the same', 'CONFLICT', 'The name is taken.'],
  ] as const)(
    'shows only %s message when the next request fails, and keeps the values',
    async (_name, code, text) => {
      createAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
      renderCreateForm();
      typeName('Food');
      await submitAndWaitForMessage('The name is taken.');

      const answerRequest = await submitAndHoldRequest();
      await answerRequest({ status: 'error', code });
      await waitForSubmitButton({ isDisabled: false });

      expect(getAlertTextList()).toEqual([text]);
      expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Food');
      expect(createAction.mock.calls.map(([{ name }]) => name)).toEqual(['Food', 'Food']);
    },
  );
});

const LOST_CONNECTION = new TypeError('Failed to fetch');

const waitForLostSave = async (submitName: string): Promise<void> => {
  await screen.findByText('Something went wrong.');
  await waitForSubmitButton({ isDisabled: false, name: submitName });
  expect(getAlertTextList()).toEqual(['Something went wrong.']);
  expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Groceries');
  expect(router.push).not.toHaveBeenCalled();
};

const saveAndLoseHeldRequest = async (
  action: typeof createAction | typeof updateAction,
  submitName: string,
): Promise<void> => {
  const request = prepareDeferred<void>();
  action.mockImplementationOnce(async () => {
    await request.promise;
    throw LOST_CONNECTION;
  });

  clickButton(submitName);
  await waitForSubmitButton({ isDisabled: true, name: submitName });
  expect(getAlertTextList()).toEqual([]);

  request.resolve();
  await waitForLostSave(submitName);
};

const saveAndWaitForList = async (submitName: string): Promise<void> => {
  clickButton(submitName);
  await waitFor(() => {
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/categories');
  });
};

describe('CategoryForm: a save without an answer', () => {
  it.each([
    {
      form: 'a new',
      action: createAction,
      renderTarget: () => {
        renderCreateForm();
      },
      submitName: 'Create category',
    },
    {
      form: 'an edited',
      action: updateAction,
      renderTarget: () => {
        renderEditForm(FOOD);
      },
      submitName: 'Save changes',
    },
  ])(
    'keeps the name of $form category, and opens the list only after a save',
    async ({ action, renderTarget, submitName }) => {
      action.mockRejectedValueOnce(LOST_CONNECTION);
      renderTarget();
      typeName('Groceries');

      clickButton(submitName);
      await waitForLostSave(submitName);
      await saveAndLoseHeldRequest(action, submitName);
      action.mockResolvedValueOnce({ status: 'success' });
      await saveAndWaitForList(submitName);

      const [firstCall, ...laterCallList] = action.mock.calls;
      expect(laterCallList).toEqual([firstCall, firstCall]);
    },
  );
});

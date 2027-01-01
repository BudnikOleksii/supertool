import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { CreateDishAction } from '../api/create-create-dish-action';
import type { DeleteDishAction } from '../api/create-delete-dish-action';
import type { UpdateDishAction } from '../api/create-update-dish-action';

import { AddDishButton } from './AddDishButton';
import { DishFormProvider } from './DishFormProvider';
import { DishRows } from './DishRows';
import { DishSavedNotice } from './DishSavedNotice';
import { buildDish } from './test-support/build-dish';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  useRouter: () => ({ replace }),
}));

type SaveResult = Awaited<ReturnType<CreateDishAction>>;

const PLACE = { search: 'bor', page: 2 };
const SAVED: SaveResult = { status: 'success', place: PLACE };
const FAILED: SaveResult = { status: 'error', code: 'UNKNOWN' };
const FAILURE_TEXT = 'Something went wrong. Please try again.';
const DISH = buildDish({ measure: 'hundredGrams', calories: 120 });

const DISH_OF_RECIPE = { ...DISH, recipeId: 'recipe-1', areCaloriesFromRecipe: true };

const createAction = vi.fn<CreateDishAction>();
const updateAction = vi.fn<UpdateDishAction>();
const deleteAction = vi.fn<DeleteDishAction>();

const renderDishes = (dish = DISH): void => {
  render(
    <DishFormProvider createAction={createAction} updateAction={updateAction} place={PLACE}>
      <AddDishButton />
      <DishSavedNotice />
      <DishRows dishList={[dish]} place={PLACE} deleteAction={deleteAction} />
    </DishFormProvider>,
    { wrapper: TestMessages },
  );
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const fillNewDish = (): void => {
  press('Add dish');
  type('Name', '  Salad ');
  type('Calories, kcal', '90');
};

const waitUntilClosed = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
};

const waitForSaveButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
      isDisabled,
    );
  });
};

beforeEach(() => {
  createAction.mockResolvedValue(SAVED);
  updateAction.mockResolvedValue(SAVED);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('a new dish', () => {
  it('is per portion until another measure is chosen', async () => {
    renderDishes();
    fillNewDish();

    expect(screen.getByRole('radio', { name: 'Per portion' }).ariaChecked).toBe('true');
    press('Save');
    await waitUntilClosed();

    expect(createAction).toHaveBeenCalledExactlyOnceWith({
      values: { name: 'Salad', measure: 'portion', calories: '90' },
      place: PLACE,
      locale: 'en',
    });
    expect(screen.getByRole('alert').textContent).toBe('The dish “Salad” was saved.');
    expect(replace).not.toHaveBeenCalled();
  });

  it('can be per 100 g', async () => {
    renderDishes();
    fillNewDish();

    fireEvent.click(screen.getByRole('radio', { name: 'Per 100 g' }));
    press('Save');
    await waitUntilClosed();

    expect(createAction.mock.calls).toMatchObject([[{ values: { measure: 'hundredGrams' } }]]);
  });

  it('opens the page of the list that holds it, and keeps the message', async () => {
    createAction.mockResolvedValue({ status: 'success', place: { search: undefined, page: 3 } });
    renderDishes();
    fillNewDish();

    press('Save');
    await waitUntilClosed();

    expect(replace).toHaveBeenCalledExactlyOnceWith({ pathname: '/dishes', query: { page: '3' } });
    screen.getByText('The dish “Salad” was saved.');
  });

  it('starts empty again after a cancel', async () => {
    renderDishes();
    fillNewDish();
    press('Cancel');
    await waitUntilClosed();

    press('Add dish');

    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('');
    expect(createAction).not.toHaveBeenCalled();
  });
});

describe('a change of a dish', () => {
  it('opens the stored values and sends the new ones', async () => {
    renderDishes();
    press('Edit “Borscht”');

    screen.getByRole('dialog', { name: 'Edit dish' });
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Borscht');
    expect(screen.getByRole('radio', { name: 'Per 100 g' }).ariaChecked).toBe('true');
    type('Calories, kcal', '130');
    press('Save');
    await waitUntilClosed();

    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: DISH.id,
      values: { name: 'Borscht', measure: 'hundredGrams', calories: '130' },
      isNameOnly: false,
      place: PLACE,
      locale: 'en',
    });
    expect(createAction).not.toHaveBeenCalled();
  });
});

describe('the dish of a recipe', () => {
  it('offers its name alone and says where the calories come from', () => {
    renderDishes(DISH_OF_RECIPE);
    press('Edit “Borscht”');

    const dialog = screen.getByRole('dialog', { name: 'Edit dish' });
    expect(dialog.textContent).toContain('120 kcal per 100 g');
    screen.getByText('The name changes in the dish and in its recipe.');
    screen.getByText('The calories come from the recipe and change with it.');
    expect(screen.getAllByRole('textbox')).toEqual([screen.getByLabelText('Name')]);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('sends its new name alone', async () => {
    renderDishes(DISH_OF_RECIPE);
    press('Edit “Borscht”');
    type('Name', 'Green borscht');
    press('Save');
    await waitUntilClosed();
    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: DISH.id,
      values: { name: 'Green borscht', measure: 'hundredGrams', calories: '120' },
      isNameOnly: true,
      place: PLACE,
      locale: 'en',
    });
  });

  it('offers every field while the recipe does not know its calories', async () => {
    renderDishes({ ...DISH_OF_RECIPE, areCaloriesFromRecipe: false });
    press('Edit “Borscht”');
    type('Calories, kcal', '130');
    press('Save');
    await waitUntilClosed();

    expect(updateAction.mock.calls).toMatchObject([
      [{ values: { calories: '130' }, isNameOnly: false }],
    ]);
  });

  it('explains a refused change and keeps the typed values', async () => {
    updateAction.mockResolvedValue({ status: 'error', code: 'CONFLICT' });
    renderDishes();
    press('Edit “Borscht”');
    type('Calories, kcal', '130');
    press('Save');

    await screen.findByText(/^The calories of this dish now come from its recipe/u);
    expect(screen.getByLabelText<HTMLInputElement>('Calories, kcal').value).toBe('130');
  });
});

describe('a save that fails', () => {
  it.each([
    ['an error', async (): Promise<SaveResult> => FAILED],
    ['no answer', async (): Promise<SaveResult> => Promise.reject(new TypeError('Lost'))],
  ])('keeps the typed values after %s, and can be repeated', async (_name, answer) => {
    createAction.mockImplementationOnce(answer);
    renderDishes();
    fillNewDish();

    press('Save');
    await screen.findByText(FAILURE_TEXT);
    expect(screen.getByLabelText<HTMLInputElement>('Calories, kcal').value).toBe('90');

    await waitForSaveButton({ isDisabled: false });
    press('Save');
    await waitUntilClosed();
    screen.getByText('The dish “Salad” was saved.');
  });

  it('forgets its message when the form is opened again', async () => {
    createAction.mockResolvedValue(FAILED);
    renderDishes();
    fillNewDish();
    press('Save');
    await screen.findByRole('alert');
    await waitForSaveButton({ isDisabled: false });
    press('Cancel');
    await waitUntilClosed();

    press('Add dish');

    expect(screen.queryByRole('alert')).toBeNull();
  });
});

const saveTwice = async (): Promise<void> => {
  renderDishes();
  fillNewDish();
  press('Save');
  await waitForSaveButton({ isDisabled: true });
  press('Save');
};

const tryToClose = (): void => {
  press('Close');
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
};

describe('a save that still runs', () => {
  it('sends one request for a double click, and does not close', async () => {
    const { promise, resolve } = prepareDeferred<SaveResult>();
    createAction.mockReturnValue(promise);
    await saveTwice();

    tryToClose();
    screen.getByRole('dialog');

    await act(async () => {
      resolve(SAVED);
      await promise;
    });
    await waitUntilClosed();
    expect(createAction).toHaveBeenCalledOnce();
  });
});

describe('the message about a saved dish', () => {
  it.each(['Add dish', 'Edit “Borscht”', 'Delete “Borscht”'])(
    'goes away with "%s"',
    async (name) => {
      renderDishes();
      fillNewDish();
      press('Save');
      await screen.findByText('The dish “Salad” was saved.');
      await waitUntilClosed();

      press(name);

      await waitFor(() => {
        expect(screen.queryByText('The dish “Salad” was saved.')).toBeNull();
      });
    },
  );
});

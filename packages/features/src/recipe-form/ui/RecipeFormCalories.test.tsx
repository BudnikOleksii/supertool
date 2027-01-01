import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  DishResponseDto,
  RecipeIngredientResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import type { StoreDishResult } from '@supertool/entities/src/dish/api/store-dish';
import { buildDish } from '@supertool/port-fakes/src/build-dish';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import type { AddProductAction } from '../api/create-add-product-action';
import type { SaveRecipeAction } from '../api/create-save-recipe-action';

import { RecipeForm } from './RecipeForm';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a' }));

const EGG = buildDish({ id: 'egg', name: 'Egg', measure: 'portion', calories: 125 });
const FLOUR = buildDish({ id: 'flour', name: 'Flour', calories: 85 });
const MILK = buildDish({ id: 'milk', name: 'Milk', calories: 60 });
const DISH_LIST = [
  EGG,
  FLOUR,
  buildDish({ id: 'eggs', name: 'Eggs with herbs', recipeId: 'recipe-9' }),
];
const KEPT_EGG = buildRecipeIngredient({
  id: 'kept',
  name: 'Egg',
  quantity: 2,
  unit: 'portions',
  measure: 'portion',
  caloriesPerMeasure: 80,
  calories: 160,
});
const GONE_TEXT = 'This item is not in your list any more. Remove the link to keep the plain name.';

const saveAction = vi.fn<SaveRecipeAction>();
const addProductAction = vi.fn<AddProductAction>();

const getField = (name: string): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(name, { selector: 'input, textarea' });

const getButton = (name: string): HTMLButtonElement =>
  screen.getByRole<HTMLButtonElement>('button', { name });

const type = (name: string, value: string): void => {
  const field = getField(name);
  field.focus();
  fireEvent.input(field, { target: { value }, inputType: 'insertText' });
};

const press = async (name: string): Promise<void> => {
  const button = screen.getByRole('button', { name, hidden: true });
  button.focus();

  await act(async () => {
    fireEvent.click(button);
  });
};

const choose = async (fieldName: string, optionName: string): Promise<void> => {
  fireEvent.click(screen.getByRole('combobox', { name: fieldName }));
  const option = await screen.findByRole('option', { name: optionName });

  await act(async () => {
    fireEvent.pointerDown(option);
    fireEvent.click(option);
  });
};

const getDescription = (name: string): string | undefined => {
  const id = getField(name).getAttribute('aria-describedby');

  return id === null ? undefined : document.querySelector(`[id="${id}"]`)?.textContent;
};

const buildRecipe = (ingredientList: RecipeIngredientResponseDto[]): RecipeResponseDto => ({
  id: 'recipe-1',
  name: 'Borscht',
  ingredientList,
  stepList: ['Boil'],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
});

const renderForm = (
  recipe: RecipeResponseDto | null = null,
  dishList: DishResponseDto[] | null = DISH_LIST,
): void => {
  render(
    <RecipeForm
      recipe={recipe}
      dishList={dishList}
      saveAction={saveAction}
      addProductAction={addProductAction}
    />,
    { wrapper: TestMessages },
  );
};

const chooseDish = async (number: string, text: string, optionName: string): Promise<void> => {
  const field = getField(`Ingredient ${number}`);
  field.focus();
  type(`Ingredient ${number}`, text);
  const option = await screen.findByRole('option', { name: optionName });

  await act(async () => {
    fireEvent.click(option);
  });
};

const fillIngredients = async (): Promise<void> => {
  renderForm();
  await chooseDish('1', 'eg', 'Egg 125 kcal per portion');
  type('Amount of ingredient 1', '0,5');
  await press('Add ingredient');
  await chooseDish('2', 'flo', 'Flour 85 kcal per 100 g');
  type('Amount of ingredient 2', '150');
};

const getIngredient = (number: string): HTMLElement =>
  screen.getByRole('group', { name: new RegExp(`^Ingredient ${number} `, 'u') });

const getCaloriesText = (): string | null =>
  screen.getByRole('region', { name: 'Calories' }).textContent;

const getSentValues = () => {
  const [input] = saveAction.mock.lastCall ?? [];

  return input?.values;
};

beforeEach(() => {
  saveAction.mockResolvedValue({ status: 'idle' });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('an ingredient from the list of dishes', () => {
  it('is offered with its calories, but not when it has a recipe of its own', async () => {
    renderForm();
    getField('Ingredient 1').focus();
    type('Ingredient 1', 'eg');
    await screen.findByRole('option');

    expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
      'Egg 125 kcal per portion',
    ]);
  });

  it('gives its name, its unit and its calories, and the focus goes to the amount', async () => {
    renderForm();
    await chooseDish('1', 'eg', 'Egg 125 kcal per portion');

    within(getIngredient('1')).getByText('Egg');
    within(getIngredient('1')).getByText('125 kcal per portion');
    expect(screen.queryByRole('combobox', { name: 'Ingredient 1' })).toBeNull();
    const unit = screen.getByRole<HTMLButtonElement>('combobox', { name: 'Unit of ingredient 1' });
    expect(unit.textContent).toContain('portions');
    expect(unit.disabled).toBe(true);
    expect(document.activeElement).toBe(getField('Amount of ingredient 1'));
  });

  it('is sent with its id and its measure', async () => {
    renderForm();
    await chooseDish('1', 'eg', 'Egg 125 kcal per portion');
    type('Name', 'Omelette');
    await press('Save');

    expect(getSentValues()?.ingredientList).toEqual([
      {
        ingredientId: null,
        name: 'Egg',
        quantity: '',
        unit: 'portions',
        link: { dishId: 'egg', measure: 'portion', caloriesPerMeasure: 125 },
      },
    ]);
  });

  it('keeps the plain name that was typed without a choice', async () => {
    renderForm();
    type('Name', 'Omelette');
    type('Ingredient 1', 'Egg');

    await press('Save');

    expect(getSentValues()?.ingredientList).toMatchObject([{ name: 'Egg', link: null }]);
  });

  it('becomes a plain one without its link: the name and the amount stay', async () => {
    renderForm();
    await chooseDish('1', 'flo', 'Flour 85 kcal per 100 g');
    type('Amount of ingredient 1', '150');
    screen.getByText('128 kcal');

    await press('Remove the link of ingredient 1');

    expect(getField('Ingredient 1').value).toBe('Flour');
    expect(getField('Amount of ingredient 1').value).toBe('150');
    expect(screen.queryByText('128 kcal')).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(getField('Ingredient 1'));
    });
  });

  it('moves with its amount and its calories', async () => {
    renderForm();
    await chooseDish('1', 'eg', 'Egg 125 kcal per portion');
    await press('Add ingredient');
    type('Ingredient 2', 'Salt');

    await press('Move ingredient 1 down');

    expect(getField('Ingredient 1').value).toBe('Salt');
    within(getIngredient('2')).getByText('Egg');
  });

  it('says when the list could not be read, and can be typed', () => {
    renderForm(null, null);

    screen.getByText(/^Your dishes could not be loaded/u);
    type('Ingredient 1', 'Salt');
    expect(getField('Ingredient 1').value).toBe('Salt');
  });
});

describe('a stored ingredient that kept its calories', () => {
  beforeEach(() => {
    renderForm(buildRecipe([KEPT_EGG]));
  });

  it('says that it no longer follows the list and is sent with its id', async () => {
    within(getIngredient('1')).getByText('It no longer follows your list of dishes.');
    within(getIngredient('1')).getByText('80 kcal per portion');

    await press('Save');

    expect(getSentValues()?.ingredientList).toEqual([
      {
        ingredientId: 'kept',
        name: 'Egg',
        quantity: '2',
        unit: 'portions',
        link: { dishId: null, measure: 'portion', caloriesPerMeasure: 80 },
      },
    ]);
  });

  it('loses its calories with the link, so it is sent without its id', async () => {
    await press('Remove the link of ingredient 1');
    await press('Save');

    expect(getSentValues()?.ingredientList).toMatchObject([
      { ingredientId: null, name: 'Egg', quantity: '2', link: null },
    ]);
  });
});

const openDialog = async (): Promise<void> => {
  renderForm();
  type('Name', 'Omelette');
  type('Ingredient 1', 'Milk');
  await press('New product for ingredient 1');
};
const getInDialog = (label: string): HTMLInputElement =>
  within(screen.getByRole('dialog')).getByLabelText<HTMLInputElement>(label);

const getInDialogButton = (name: string): HTMLButtonElement =>
  within(screen.getByRole('dialog')).getByRole<HTMLButtonElement>('button', { name });

describe('a new product in an ingredient', () => {
  it('is stored and chosen in the ingredient', async () => {
    addProductAction.mockResolvedValue({ status: 'success', dish: MILK });
    await openDialog();
    expect(getInDialog('Name').value).toBe('Milk');
    fireEvent.change(getInDialog('Calories, kcal'), { target: { value: '60' } });
    await press('Add');

    expect(addProductAction).toHaveBeenCalledExactlyOnceWith({
      name: 'Milk',
      measure: 'hundredGrams',
      calories: '60',
    });
    expect(saveAction).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(document.activeElement).toBe(getField('Amount of ingredient 1'));
    });
    within(getIngredient('1')).getByText('60 kcal per 100 g');
    expect(getField('Name').value).toBe('Omelette');
  });

  it('is offered in the next ingredient', async () => {
    addProductAction.mockResolvedValue({ status: 'success', dish: MILK });
    await openDialog();
    fireEvent.change(getInDialog('Calories, kcal'), { target: { value: '60' } });
    await press('Add');
    await press('Add ingredient');
    await chooseDish('2', 'mil', 'Milk 60 kcal per 100 g');
    within(getIngredient('2')).getByText('Milk');
  });

  it('is stored once on a double click', async () => {
    const { promise, resolve } = prepareDeferred<StoreDishResult>();
    addProductAction.mockReturnValue(promise);
    await openDialog();
    fireEvent.change(getInDialog('Calories, kcal'), { target: { value: '60' } });
    const button = getInDialogButton('Add');
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    await act(async () => {
      resolve({ status: 'success', dish: MILK });
      await promise;
    });

    expect(addProductAction).toHaveBeenCalledOnce();
  });

  it('stays open while the request runs, so that a failure is shown', async () => {
    const { promise, resolve } = prepareDeferred<StoreDishResult>();
    addProductAction.mockReturnValue(promise);
    await openDialog();
    fireEvent.change(getInDialog('Calories, kcal'), { target: { value: '60' } });
    await press('Add');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(getInDialogButton('Close'));
    await act(async () => {
      resolve({ status: 'error', code: 'INTERNAL_ERROR' });
      await promise;
    });

    expect(screen.getByRole('dialog').textContent).toContain('Something went wrong.');
  });

  it('shows a wrong value and sends nothing', async () => {
    await openDialog();
    await press('Add');

    screen.getByText('Enter the calories.');
    expect(addProductAction).not.toHaveBeenCalled();
    expect(saveAction).not.toHaveBeenCalled();
  });

  it('keeps the typed values after a failure, and “Cancel” changes nothing', async () => {
    addProductAction.mockRejectedValue(new Error('offline'));
    await openDialog();
    fireEvent.change(getInDialog('Calories, kcal'), { target: { value: '60' } });
    await press('Add');

    screen.getByText('Something went wrong. Please try again.');
    expect(getInDialog('Calories, kcal').value).toBe('60');

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(getField('Ingredient 1').value).toBe('Milk');
  });
});

describe('the yield and the calories of the form', () => {
  it('shows the total of the exact values, and the calories of the recipe with the yield', async () => {
    await fillIngredients();
    screen.getByText('63 kcal');
    screen.getByText('128 kcal');
    expect(getCaloriesText()).toBe(
      'CaloriesWhole recipe: 190 kcalTo see the calories of one portion or of 100 g, say how much comes out.',
    );

    type('Yield', '4');
    expect(getCaloriesText()).toBe('CaloriesWhole recipe: 190 kcal48 kcal per portion');

    await choose('Unit of the yield', 'grams');
    type('Yield', '200');
    expect(getCaloriesText()).toBe('CaloriesWhole recipe: 190 kcal95 kcal per 100 g');
  });

  it('asks for a check of a wrong amount instead of the total', () => {
    renderForm(buildRecipe([KEPT_EGG]));
    type('Amount of ingredient 1', '0');

    expect(getCaloriesText()).toBe('CaloriesCheck the ingredients to see the calories.');
  });

  it.each([
    [false, /now 250 kcal per portion, after the save 40 kcal per portion/u],
    [true, null],
  ])(
    'shows the change of the dish of a stored recipe: its calories are from the recipe %s',
    (areCaloriesFromRecipe, text) => {
      const dish = buildDish({
        id: 'borscht',
        measure: 'portion',
        calories: 250,
        recipeId: 'recipe-1',
        areCaloriesFromRecipe,
      });
      renderForm(buildRecipe([KEPT_EGG]), [...DISH_LIST, dish]);
      type('Yield', '4');

      expect(getCaloriesText()).toMatch(text ?? /40 kcal per portion$/u);
    },
  );

  it('sends the yield', async () => {
    await fillIngredients();
    type('Name', 'Omelette');
    type('Yield', '4');
    await press('Save');

    expect(getSentValues()?.yield).toEqual({ quantity: '4', unit: 'portions' });
  });

  it('names the ingredients whose calories are missing', async () => {
    await fillIngredients();
    await press('Add ingredient');
    type('Ingredient 3', 'Cabbage');
    expect(getCaloriesText()).toContain('190 kcal');

    type('Amount of ingredient 3', '100');

    expect(getCaloriesText()).toContain('No calories are known for: Cabbage.');
    expect(getCaloriesText()).not.toContain('190 kcal');
  });

  it('asks for an ingredient with calories, and for a check of a strange yield', async () => {
    renderForm();
    expect(getCaloriesText()).toContain('add an ingredient with calories');

    await chooseDish('1', 'eg', 'Egg 125 kcal per portion');
    type('Amount of ingredient 1', '100');
    type('Yield', '0.01');
    expect(getCaloriesText()).toContain('The result is above 10,000 kcal.');

    type('Name', 'Omelette');
    await press('Save');
    expect(saveAction).toHaveBeenCalledOnce();
  });

  it('shows a wrong yield at its field and sends nothing', async () => {
    renderForm(buildRecipe([KEPT_EGG]));
    type('Yield', '100.01');
    expect(getCaloriesText()).toBe(
      'CaloriesWhole recipe: 160 kcalTo see the calories of one portion or of 100 g, say how much comes out.',
    );
    await press('Save');

    expect(getDescription('Yield')).toBe(
      'Enter a number above 0 and up to 100, with at most two decimals.',
    );
    expect(saveAction).not.toHaveBeenCalled();
  });
});

describe('a save that the API refuses because of an ingredient', () => {
  beforeEach(async () => {
    saveAction.mockResolvedValueOnce({
      status: 'error',
      code: 'NOT_FOUND',
      ingredientProblemList: [{ index: 1, problem: 'dishGone' }],
    });
    await fillIngredients();
    type('Name', 'Omelette');
    await press('Save');
  });

  it('shows the reason at the ingredient and keeps what was typed', () => {
    screen.getByText('The recipe was not saved. Check the marked ingredients.');
    within(getIngredient('2')).getByText(GONE_TEXT);
    expect(within(getIngredient('1')).queryByText(GONE_TEXT)).toBeNull();
    expect(getField('Name').value).toBe('Omelette');
    const errorId = getButton('Remove the link of ingredient 2').getAttribute('aria-describedby');
    expect(document.querySelector(`[id="${errorId}"]`)?.textContent).toBe(GONE_TEXT);
  });

  it('can be repeated without the link', async () => {
    await press('Remove the link of ingredient 2');
    expect(screen.queryByText(GONE_TEXT)).toBeNull();
    await press('Save');

    expect(getSentValues()?.ingredientList).toMatchObject([
      { name: 'Egg', link: { dishId: 'egg' } },
      { name: 'Flour', link: null },
    ]);
  });
});

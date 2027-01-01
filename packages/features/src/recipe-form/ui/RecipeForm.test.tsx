import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import type { SaveRecipeAction } from '../api/create-save-recipe-action';

import { RecipeForm } from './RecipeForm';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a' }));

const ONE = 1;
const TWICE = 2;
const MAX_COUNT = 50;
const TOO_LONG_STEP_LENGTH = 1001;
const CONTENT_MESSAGE = 'Add at least one ingredient or one step.';
const UNKNOWN_TEXT = 'Something went wrong. Please try again.';

const saveAction = vi.fn<SaveRecipeAction>();

const writeSteps = async (first: string, second: string, third: string): Promise<void> => {
  type('Step 1', first);
  await press('Add step');
  type('Step 2', second);
  await press('Add step');
  type('Step 3', third);
};

const pressUntilFull = async (name: string): Promise<void> => {
  const button = getButton(name);

  await act(async () => {
    Array.from({ length: MAX_COUNT - ONE }).forEach(() => {
      fireEvent.click(button);
    });
  });
};

const getStepTextList = (): string[] =>
  screen.getAllByRole<HTMLTextAreaElement>('textbox', { name: /^Step / }).map(({ value }) => value);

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

const renderForm = (recipe: RecipeResponseDto | null = null): void => {
  render(
    <RecipeForm recipe={recipe} dishList={[]} saveAction={saveAction} addProductAction={vi.fn()} />,
    { wrapper: TestMessages },
  );
};

beforeEach(() => {
  saveAction.mockResolvedValue({ status: 'idle' });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the items of the form of a recipe', () => {
  beforeEach(() => {
    renderForm();
  });

  it('starts with one empty ingredient in grams and one empty step', () => {
    expect(screen.getAllByRole('textbox').map((field) => field.getAttribute('aria-label'))).toEqual(
      [null, 'Amount of ingredient 1', null, null],
    );
    expect(getField('Ingredient 1').value).toBe('');
    expect(getField('Step 1').tagName).toBe('TEXTAREA');
    const unit = screen.getByRole('combobox', { name: 'Unit of ingredient 1' });
    expect(unit.textContent).toContain('grams');
    expect(
      within(screen.getByRole('region', { name: 'Ingredients' })).getByText<HTMLLabelElement>(
        'Unit',
      ).htmlFor,
    ).toBe(unit.id);
  });

  it('adds an ingredient and a step at the end and puts the focus into it', async () => {
    await press('Add ingredient');
    expect(document.activeElement).toBe(getField('Ingredient 2'));

    await press('Add step');
    expect(document.activeElement).toBe(getField('Step 2'));
  });

  it('moves a step, and the focus stays on the moved one', async () => {
    await writeSteps('A', 'B', 'C');

    await press('Move step 3 up');
    expect(getStepTextList()).toEqual(['A', 'C', 'B']);
    expect(document.activeElement).toBe(getButton('Move step 2 up'));

    await press('Move step 2 up');
    expect(getStepTextList()).toEqual(['C', 'A', 'B']);
    expect(getButton('Move step 1 up').disabled).toBe(true);
    expect(document.activeElement).toBe(getButton('Move step 1 down'));
  });

  it('moves an ingredient with its amount', async () => {
    type('Ingredient 1', 'Salt');
    type('Amount of ingredient 1', '5');
    await press('Add ingredient');
    type('Ingredient 2', 'Egg');

    await press('Move ingredient 2 up');

    expect(getField('Ingredient 1').value).toBe('Egg');
    expect(getField('Ingredient 2').value).toBe('Salt');
    expect(getField('Amount of ingredient 2').value).toBe('5');
    expect(document.activeElement).toBe(getButton('Move ingredient 1 down'));
  });

  it('moves a step down, and no further than the end', async () => {
    await writeSteps('C', 'A', 'B');

    await press('Move step 1 down');
    expect(getStepTextList()).toEqual(['A', 'C', 'B']);
    expect(document.activeElement).toBe(getButton('Move step 2 down'));
    expect(getButton('Move step 3 down').disabled).toBe(true);
  });

  it('removes an item, numbers the others again and keeps the focus in the list', async () => {
    await writeSteps('A', 'B', 'C');

    await press('Remove step 1');

    expect(getStepTextList()).toEqual(['B', 'C']);
    expect(document.activeElement).toBe(getButton('Add step'));

    await press('Remove ingredient 1');

    expect(screen.queryByLabelText('Ingredient 1')).toBeNull();
    expect(document.activeElement).toBe(getButton('Add ingredient'));
  });

  it.each([
    ['Add ingredient', 'A recipe has at most 50 ingredients.'],
    ['Add step', 'A recipe has at most 50 steps.'],
  ])('disables “%s” at the limit and says why', async (name, text) => {
    expect(screen.queryByText(text)).toBeNull();

    await pressUntilFull(name);

    expect(getButton(name).disabled).toBe(true);
    screen.getByText(text);
  });
});

describe('a save of a recipe', () => {
  beforeEach(() => {
    renderForm();
  });

  it('sends what is typed, without the empty items', async () => {
    type('Name', 'Borscht');
    type('Ingredient 1', 'Beetroot');
    type('Amount of ingredient 1', '300');
    await press('Add ingredient');
    await writeSteps('Chop', '', 'Boil');

    await press('Save');

    expect(saveAction).toHaveBeenCalledExactlyOnceWith({
      id: null,
      dishId: null,
      values: {
        name: 'Borscht',
        ingredientList: [
          { ingredientId: null, name: 'Beetroot', quantity: '300', unit: 'grams', link: null },
          { ingredientId: null, name: '', quantity: '', unit: 'grams', link: null },
        ],
        stepList: [{ text: 'Chop' }, { text: '' }, { text: 'Boil' }],
        yield: { quantity: '', unit: 'portions' },
      },
      locale: 'en',
    });
  });

  it('asks for one ingredient or one step, until there is one', async () => {
    type('Name', 'Borscht');
    expect(screen.queryByText(CONTENT_MESSAGE)).toBeNull();

    await press('Save');
    screen.getByText(CONTENT_MESSAGE);
    expect(saveAction).not.toHaveBeenCalled();

    await act(async () => {
      type('Step 1', 'Boil');
    });
    expect(screen.queryByText(CONTENT_MESSAGE)).toBeNull();

    await press('Save');
    expect(saveAction).toHaveBeenCalledOnce();
  });

  it('shows each wrong value at its field and sends nothing', async () => {
    type('Amount of ingredient 1', '1.5');
    type('Step 1', 'x'.repeat(TOO_LONG_STEP_LENGTH));

    await press('Save');

    expect(getDescription('Name')).toBe('Enter a name.');
    expect(getDescription('Ingredient 1')).toBe('Enter a name.');
    expect(getDescription('Amount of ingredient 1')).toBe('Enter a whole number from 1 to 10,000.');
    expect(getDescription('Step 1')).toBe('Use at most 1,000 characters.');
    expect(document.activeElement).toBe(getField('Name'));
    expect(saveAction).not.toHaveBeenCalled();
  });

  it('checks the amount again when the unit is changed', async () => {
    type('Amount of ingredient 1', '1.5');
    await press('Save');
    expect(getDescription('Amount of ingredient 1')).toBe('Enter a whole number from 1 to 10,000.');

    await choose('Unit of ingredient 1', 'portions');

    expect(getDescription('Amount of ingredient 1')).toBeUndefined();
  });

  it('checks the name again when the amount is cleared', async () => {
    type('Name', 'Borscht');
    type('Amount of ingredient 1', '5');
    await press('Save');
    expect(getDescription('Ingredient 1')).toBe('Enter a name.');

    await act(async () => {
      type('Amount of ingredient 1', '');
    });

    expect(getDescription('Ingredient 1')).toBeUndefined();
  });

  it('keeps the typed text after a failed save and saves on the second try', async () => {
    saveAction.mockRejectedValueOnce(new Error('offline'));
    type('Name', 'Borscht');
    type('Step 1', 'Chop');

    await press('Save');

    screen.getByText(UNKNOWN_TEXT);
    expect(getField('Name').value).toBe('Borscht');
    expect(getStepTextList()).toEqual(['Chop']);

    await press('Save');

    expect(screen.queryByText(UNKNOWN_TEXT)).toBeNull();
    expect(saveAction).toHaveBeenCalledTimes(TWICE);
  });

  it('stores one recipe on a double click', async () => {
    saveAction.mockReturnValue(prepareDeferred<ActionState>().promise);
    type('Name', 'Borscht');
    type('Step 1', 'Boil');

    await act(async () => {
      fireEvent.click(getButton('Save'));
      fireEvent.click(getButton('Save'));
    });

    expect(getButton('Save').disabled).toBe(true);
    expect(saveAction).toHaveBeenCalledOnce();
  });
});

describe('the form of a stored recipe', () => {
  beforeEach(() => {
    renderForm({
      id: 'recipe-1',
      name: 'Borscht',
      ingredientList: [
        buildRecipeIngredient({ id: 'egg', name: 'Egg', quantity: 0.5, unit: 'portions' }),
      ],
      stepList: ['Chop', 'Boil'],
      ...UNKNOWN_RECIPE_CALORIES,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    });
  });

  it('opens with its values and sends the changed ones with its id', async () => {
    expect(getField('Name').value).toBe('Borscht');
    expect(getField('Amount of ingredient 1').value).toBe('0.5');
    type('Step 2', 'Boil for an hour');

    await press('Save');

    expect(saveAction).toHaveBeenCalledExactlyOnceWith({
      id: 'recipe-1',
      dishId: null,
      values: {
        name: 'Borscht',
        ingredientList: [
          { ingredientId: 'egg', name: 'Egg', quantity: '0.5', unit: 'portions', link: null },
        ],
        stepList: [{ text: 'Chop' }, { text: 'Boil for an hour' }],
        yield: { quantity: '', unit: 'portions' },
      },
      locale: 'en',
    });
  });

  it('leads back to the recipe with “Cancel”', () => {
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/recipes/recipe-1',
    );
  });

  it('says that the recipe is gone and keeps what was typed', async () => {
    saveAction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    type('Step 1', 'Slice');

    await press('Save');

    screen.getByText('This recipe no longer exists.');
    expect(getStepTextList()).toEqual(['Slice', 'Boil']);
  });
});

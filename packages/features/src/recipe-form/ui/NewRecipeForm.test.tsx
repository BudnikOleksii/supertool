import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { buildDish } from '@supertool/port-fakes/src/build-dish';

import type { SaveRecipeAction } from '../api/create-save-recipe-action';
import type { RecipeDish } from '../model/find-recipe-dish';

import { NewRecipeForm } from './NewRecipeForm';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a' }));

const BORSCHT = buildDish({ id: 'borscht', name: 'Borscht', measure: 'portion', calories: 250 });
const BEETROOT = buildDish({ id: 'beetroot', name: 'Beetroot', measure: 'portion', calories: 310 });
const DISH_LIST = [BORSCHT, BEETROOT];
const READY: RecipeDish = { status: 'ready', dish: BORSCHT };

const saveAction = vi.fn<SaveRecipeAction>();

const buildForm = (recipeDish: RecipeDish) => (
  <NewRecipeForm
    recipeDish={recipeDish}
    dishList={DISH_LIST}
    saveAction={saveAction}
    addProductAction={vi.fn()}
  />
);

const type = (label: string, value: string): void => {
  const field = screen.getByLabelText(label, { selector: 'input' });
  field.focus();
  fireEvent.input(field, { target: { value }, inputType: 'insertText' });
};

const chooseBeetroot = async (): Promise<void> => {
  type('Ingredient 1', 'e');
  const option = await screen.findByRole('option');
  await act(async () => {
    fireEvent.click(option);
  });
  type('Amount of ingredient 1', '1');
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  });
};

beforeEach(() => {
  saveAction.mockResolvedValue({ status: 'idle' });
});

afterEach(() => {
  vi.resetAllMocks();
});

it('is filled in with the name of the dish and is sent with its id', async () => {
  render(buildForm(READY), { wrapper: TestMessages });

  screen.getByText('This recipe is for the dish “Borscht” of your list.');
  expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Borscht');
  expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/dishes');
  await chooseBeetroot();
  await save();

  expect(saveAction).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: null, dishId: 'borscht' }),
  );
});

it('does not offer the dish as an ingredient of its own recipe', async () => {
  render(buildForm(READY), { wrapper: TestMessages });
  type('Ingredient 1', 'b');

  const optionList = await screen.findAllByRole('option');
  expect(optionList.map(({ textContent }) => textContent)).toEqual([
    'Beetroot 310 kcal per portion',
  ]);
});

it('shows the calories of the dish before and after the save', async () => {
  render(buildForm(READY), { wrapper: TestMessages });
  await chooseBeetroot();
  expect(screen.queryByText(/^In your list of dishes/u)).toBeNull();

  type('Yield', '1');

  screen.getByText(
    'In your list of dishes: now 250 kcal per portion, after the save 310 kcal per portion.',
  );
});

it.each([
  ['dishMissing', 'This dish no longer exists, so it cannot get a recipe.'],
  ['dishHasRecipe', 'This dish has a recipe already.'],
  ['dishIsIngredient', 'This dish is an ingredient of a recipe now, so it cannot have its own.'],
] as const)('keeps the typed values after the refusal %s', async (dishProblem, text) => {
  saveAction.mockResolvedValue({ status: 'error', code: 'CONFLICT', dishProblem });
  const { rerender } = render(buildForm(READY), { wrapper: TestMessages });
  await chooseBeetroot();
  await save();
  screen.getByText(text);

  rerender(buildForm({ status: 'unavailable' }));

  expect(
    screen.getByLabelText<HTMLInputElement>('Amount of ingredient 1', { selector: 'input' }).value,
  ).toBe('1');
});

it('opens the form when the dish can be read after all', () => {
  const { rerender } = render(buildForm({ status: 'error' }), { wrapper: TestMessages });

  rerender(buildForm(READY));

  expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Borscht');
});

it.each([
  ['unavailable', /^This dish cannot get a recipe/u],
  ['error', /^The dish could not be loaded/u],
] as const)('has no form for a dish that is %s', (status, text) => {
  render(buildForm({ status }), { wrapper: TestMessages });

  screen.getByText(text);
  expect(screen.getByRole('link', { name: 'All dishes' }).getAttribute('href')).toBe('/dishes');
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

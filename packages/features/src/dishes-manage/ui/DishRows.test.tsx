import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteDishAction } from '../api/create-delete-dish-action';

import { DishFormProvider } from './DishFormProvider';
import { DishRows } from './DishRows';
import { buildDish } from './test-support/build-dish';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  useRouter: () => ({ replace: vi.fn() }),
}));

const PLACE = { search: undefined, page: 1 };
const DISH_LIST = [
  buildDish(),
  buildDish({ id: 'dish-2', name: 'Cheese', measure: 'hundredGrams', calories: 1200 }),
];
const deleteAction = vi.fn<DeleteDishAction>();

const renderRows = (dishList = DISH_LIST): void => {
  render(
    <DishFormProvider createAction={vi.fn()} updateAction={vi.fn()} place={PLACE}>
      <DishRows dishList={dishList} place={PLACE} deleteAction={deleteAction} />
    </DishFormProvider>,
    { wrapper: TestMessages },
  );
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const waitUntilClosed = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
};

const waitForConfirmButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Delete' }).disabled).toBe(
      isDisabled,
    );
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('DishRows', () => {
  it('shows the calories of a dish with its measure', () => {
    renderRows();

    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Borscht250 kcal per portionAdd recipe',
      'Cheese1,200 kcal per 100 gAdd recipe',
    ]);
  });

  it('leads from the dish of a recipe to the recipe instead of a deletion', () => {
    renderRows([buildDish({ recipeId: 'recipe-1' })]);

    expect(
      screen.getByRole('link', { name: 'From a recipe, open “Borscht”' }).getAttribute('href'),
    ).toBe('/recipes/recipe-1');
    screen.getByText('To delete the dish, delete its recipe first.');
    screen.getByRole('button', { name: 'Edit “Borscht”' });
    expect(screen.queryByRole('button', { name: 'Delete “Borscht”' })).toBeNull();
  });

  it('offers a recipe for a dish, but not for an ingredient of a recipe', () => {
    renderRows([
      buildDish(),
      buildDish({ id: 'dish-2', name: 'Cheese', isIngredient: true }),
      buildDish({ id: 'dish-3', name: 'Soup', recipeId: 'recipe-1' }),
    ]);

    const link = screen.getByRole('link', { name: /^Add recipe/u });
    expect(link.getAttribute('aria-label')).toBe('Add recipe for “Borscht”');
    expect(link.getAttribute('href')).toBe('/recipes/new?dishId=dish-1');
    screen.getByText('It is an ingredient of a recipe, so it cannot have its own.');
  });

  it('names the dish before it deletes it', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    renderRows();

    press('Delete “Cheese”');
    screen.getByText(/“Cheese” will be removed/u);
    press('Delete');
    await waitUntilClosed();

    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({
      id: 'dish-2',
      place: PLACE,
      locale: 'en',
    });
  });

  it('deletes nothing on a cancel', async () => {
    renderRows();

    press('Delete “Cheese”');
    press('Cancel');
    await waitUntilClosed();

    expect(deleteAction).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown dish', { status: 'error', code: 'NOT_FOUND' }, 'This dish no longer exists.'],
    [
      'a dish that got a recipe in the meantime',
      { status: 'error', code: 'CONFLICT' },
      'This dish belongs to a recipe now. Delete the recipe first.',
    ],
    [
      'a failed request',
      { status: 'error', code: 'UNKNOWN' },
      'Something went wrong. Please try again.',
    ],
  ] as const)(
    'stays open with a message for %s, and can be repeated',
    async (_name, answer, text) => {
      deleteAction.mockResolvedValueOnce(answer).mockResolvedValueOnce({ status: 'success' });
      renderRows();

      press('Delete “Borscht”');
      press('Delete');
      await screen.findByText(text);
      await waitForConfirmButton({ isDisabled: false });
      press('Delete');

      await waitUntilClosed();
    },
  );

  it('sends one request for a double click', async () => {
    deleteAction.mockReturnValue(prepareDeferred<{ status: 'success' }>().promise);
    renderRows();

    press('Delete “Borscht”');
    press('Delete');
    await waitForConfirmButton({ isDisabled: true });
    press('Delete');

    expect(deleteAction).toHaveBeenCalledOnce();
  });
});

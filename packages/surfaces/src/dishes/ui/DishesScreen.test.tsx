import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { startTransition } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DishesScreen } from './DishesScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

type Props = ComponentProps<typeof DishesScreen>;

const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const DISH: DishResponseDto = {
  id: 'dish-1',
  name: 'Borscht',
  measure: 'portion',
  calories: 250,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const PLACE = { search: 'bor', page: 1 };
const VALUES = { name: 'Borscht', measure: 'portion', calories: '250' };

const findAll = vi.fn<DishesApi['findAll']>();
const { dishes: API } = createFakeBackendApi({ dishes: { findAll } });
const createAction = vi.fn<Props['createDishAction']>();
const updateAction = vi.fn<Props['updateDishAction']>();
const deleteAction = vi.fn<Props['deleteDishAction']>();

const prepareScreen = (place: Props['place']): ReactElement => (
  <DishesScreen
    dishesApi={API}
    place={place}
    locale="en"
    createDishAction={createAction}
    updateDishAction={updateAction}
    deleteDishAction={deleteAction}
  />
);

const renderScreen = async () =>
  act(async () => render(prepareScreen(PLACE), { wrapper: TestMessages }));

const press = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

beforeEach(() => {
  findAll.mockResolvedValue({ data: [DISH], meta: { page: 1, limit: 50, total: 1 } });
  createAction.mockResolvedValue({ status: 'success', place: PLACE });
  updateAction.mockResolvedValue({ status: 'success', place: PLACE });
  deleteAction.mockResolvedValue({ status: 'success' });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('DishesScreen', () => {
  it('shows the title, the search of the address and the dishes', async () => {
    await renderScreen();

    expect(screen.getAllByRole('heading', { level: 1 }).map((title) => title.textContent)).toEqual([
      'My dishes',
    ]);
    expect(screen.getByLabelText<HTMLInputElement>('Search dishes by name').value).toBe('bor');
    screen.getByText('250 kcal per portion');
    expect(findAll).toHaveBeenLastCalledWith({ search: 'bor', page: 1, limit: 50 });
  });

  it('saves a new dish with the action of its host', async () => {
    await renderScreen();

    await press('Add dish');
    type('Name', 'Borscht');
    type('Calories, kcal', '250');
    await press('Save');

    expect(createAction).toHaveBeenCalledExactlyOnceWith({
      values: VALUES,
      place: PLACE,
      locale: 'en',
    });
    screen.getByText('The dish “Borscht” was saved.');
  });

  it('changes and deletes a dish with the actions of its host', async () => {
    await renderScreen();

    await press('Edit “Borscht”');
    await press('Save');
    await press('Delete “Borscht”');
    await press('Delete');

    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: DISH.id,
      values: VALUES,
      isNameOnly: false,
      place: PLACE,
      locale: 'en',
    });
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({
      id: DISH.id,
      place: PLACE,
      locale: 'en',
    });
  });

  it.each([
    ['page', { search: 'bor', page: 2 }],
    ['search', { search: 'salad', page: 1 }],
  ])('replaces the dishes with the placeholder while another %s loads', async (_name, place) => {
    const { rerender } = await renderScreen();
    findAll.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      startTransition(() => {
        rerender(prepareScreen(place));
      });
    });

    expect(screen.queryByText('250 kcal per portion')).toBeNull();
    screen.getByRole('heading', { level: 1 });
  });
});

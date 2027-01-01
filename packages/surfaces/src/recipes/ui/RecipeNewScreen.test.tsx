import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { buildDish } from '@supertool/port-fakes/src/build-dish';

import { RecipeNewScreen } from './RecipeNewScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a', redirect: vi.fn() }));

type Props = ComponentProps<typeof RecipeNewScreen>;

it('saves a recipe with the action of its host', async () => {
  const saveAction = vi.fn<Props['saveRecipeAction']>().mockResolvedValue({ status: 'idle' });
  render(
    <RecipeNewScreen
      dishId={null}
      dishChoice={{ status: 'success', dishList: [] }}
      saveRecipeAction={saveAction}
      addProductAction={vi.fn()}
    />,
    { wrapper: TestMessages },
  );

  screen.getByRole('heading', { level: 1, name: 'New recipe' });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Borscht' } });
  fireEvent.change(screen.getByLabelText('Step 1'), { target: { value: 'Boil' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  });

  expect(saveAction).toHaveBeenCalledExactlyOnceWith({
    id: null,
    dishId: null,
    values: {
      name: 'Borscht',
      ingredientList: [{ ingredientId: null, name: '', quantity: '', unit: 'grams', link: null }],
      stepList: [{ text: 'Boil' }],
      yield: { quantity: '', unit: 'portions' },
    },
    locale: 'en',
  });
});

it('saves a recipe for the dish of the address', async () => {
  const dish = buildDish({ id: 'borscht', name: 'Borscht' });
  const saveAction = vi.fn<Props['saveRecipeAction']>().mockResolvedValue({ status: 'idle' });
  render(
    <RecipeNewScreen
      dishId={dish.id}
      dishChoice={{ status: 'success', dishList: [dish] }}
      saveRecipeAction={saveAction}
      addProductAction={vi.fn()}
    />,
    { wrapper: TestMessages },
  );

  fireEvent.change(screen.getByLabelText('Step 1'), { target: { value: 'Boil' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  });

  expect(saveAction).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: null, dishId: dish.id }),
  );
});

it('says when the dishes could not be read and leaves the form', () => {
  render(
    <RecipeNewScreen
      dishId={null}
      dishChoice={{ status: 'error' }}
      saveRecipeAction={vi.fn()}
      addProductAction={vi.fn()}
    />,
    { wrapper: TestMessages },
  );

  screen.getByText(/^Your dishes could not be loaded/u);
  screen.getByRole('button', { name: 'Save' });
});

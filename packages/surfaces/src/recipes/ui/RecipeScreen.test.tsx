import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import { RecipeEditScreen } from './RecipeEditScreen';
import { RecipeNotFoundScreen } from './RecipeNotFoundScreen';
import { RecipeScreen } from './RecipeScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a', redirect: vi.fn() }));

type Props = ComponentProps<typeof RecipeScreen>;

const SAVED_TEXT = 'The recipe was saved.';
const RECIPE_RESULT: Props['recipeResult'] = {
  status: 'success',
  recipe: {
    id: 'recipe-1',
    name: 'Borscht',
    ingredientList: [],
    stepList: ['Boil'],
    ...UNKNOWN_RECIPE_CALORIES,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  },
};

const deleteAction = vi.fn<Props['deleteRecipeAction']>();
const saveAction = vi.fn<ComponentProps<typeof RecipeEditScreen>['saveRecipeAction']>();

const expectWayBack = (): void => {
  expect(screen.getByRole('link', { name: 'All recipes' }).getAttribute('href')).toBe('/recipes');
};

describe('the page of a recipe', () => {
  it('shows the recipe, and the message about the save only after a save', () => {
    const { rerender } = render(
      <RecipeScreen
        recipeResult={RECIPE_RESULT}
        isSaved={false}
        deleteRecipeAction={deleteAction}
      />,
      {
        wrapper: TestMessages,
      },
    );

    screen.getByRole('heading', { level: 1, name: 'Borscht' });
    screen.getByText('Boil');
    expect(screen.queryByText(SAVED_TEXT)).toBeNull();

    rerender(
      <RecipeScreen recipeResult={RECIPE_RESULT} isSaved deleteRecipeAction={deleteAction} />,
    );
    screen.getByText(SAVED_TEXT);
  });

  it('says that the recipe could not be read, and leads to the list', () => {
    render(
      <RecipeScreen
        recipeResult={{ status: 'error' }}
        isSaved={false}
        deleteRecipeAction={deleteAction}
      />,
      {
        wrapper: TestMessages,
      },
    );

    screen.getByRole('heading', { level: 1, name: 'The recipe could not be loaded' });
    expectWayBack();
  });

  it('says that there is no such recipe, and leads to the list', () => {
    render(<RecipeNotFoundScreen />, { wrapper: TestMessages });

    screen.getByRole('heading', { level: 1, name: 'Recipe not found' });
    expectWayBack();
  });

  it('leads to the form and deletes with the action of its host', async () => {
    deleteAction.mockResolvedValue({ status: 'idle' });
    render(
      <RecipeScreen
        recipeResult={RECIPE_RESULT}
        isSaved={false}
        deleteRecipeAction={deleteAction}
      />,
      { wrapper: TestMessages },
    );

    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      '/recipes/recipe-1/edit',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    });

    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({ id: 'recipe-1', locale: 'en' });
  });
});

describe('the page that changes a recipe', () => {
  it('opens the form with the recipe and saves with the action of its host', async () => {
    saveAction.mockResolvedValue({ status: 'idle' });
    render(
      <RecipeEditScreen
        recipeResult={RECIPE_RESULT}
        dishChoice={{ status: 'success', dishList: [] }}
        saveRecipeAction={saveAction}
        addProductAction={vi.fn()}
      />,
      {
        wrapper: TestMessages,
      },
    );

    screen.getByRole('heading', { level: 1, name: 'Edit recipe' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });

    expect(saveAction).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'recipe-1', locale: 'en' }),
    );
  });

  it('shows no empty form when the recipe could not be read', () => {
    render(
      <RecipeEditScreen
        recipeResult={{ status: 'error' }}
        dishChoice={{ status: 'success', dishList: [] }}
        saveRecipeAction={saveAction}
        addProductAction={vi.fn()}
      />,
      {
        wrapper: TestMessages,
      },
    );

    screen.getByRole('heading', { level: 1, name: 'The recipe could not be loaded' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expectWayBack();
  });
});

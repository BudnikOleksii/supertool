import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RecipeNotFoundScreen } from './RecipeNotFoundScreen';
import { RecipeScreen } from './RecipeScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a', redirect: vi.fn() }));

const SAVED_TEXT = 'The recipe was saved.';
const RECIPE_RESULT: ComponentProps<typeof RecipeScreen>['recipeResult'] = {
  status: 'success',
  recipe: {
    id: 'recipe-1',
    name: 'Borscht',
    ingredientList: [],
    stepList: ['Boil'],
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  },
};

const expectWayBack = (): void => {
  expect(screen.getByRole('link', { name: 'All recipes' }).getAttribute('href')).toBe('/recipes');
};

describe('the page of a recipe', () => {
  it('shows the recipe, and the message about the save only after a save', () => {
    const { rerender } = render(<RecipeScreen recipeResult={RECIPE_RESULT} isSaved={false} />, {
      wrapper: TestMessages,
    });

    screen.getByRole('heading', { level: 1, name: 'Borscht' });
    screen.getByText('Boil');
    expect(screen.queryByText(SAVED_TEXT)).toBeNull();

    rerender(<RecipeScreen recipeResult={RECIPE_RESULT} isSaved />);
    screen.getByText(SAVED_TEXT);
  });

  it('says that the recipe could not be read, and leads to the list', () => {
    render(<RecipeScreen recipeResult={{ status: 'error' }} isSaved={false} />, {
      wrapper: TestMessages,
    });

    screen.getByRole('heading', { level: 1, name: 'The recipe could not be loaded' });
    expectWayBack();
  });

  it('says that there is no such recipe, and leads to the list', () => {
    render(<RecipeNotFoundScreen />, { wrapper: TestMessages });

    screen.getByRole('heading', { level: 1, name: 'Recipe not found' });
    expectWayBack();
  });
});

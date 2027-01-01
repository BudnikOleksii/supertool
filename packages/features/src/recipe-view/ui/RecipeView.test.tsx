import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import { RecipeView } from './RecipeView';
import { TestMessages } from './test-support/TestMessages';

const RECIPE: RecipeResponseDto = {
  id: 'recipe-1',
  name: 'Borscht',
  ingredientList: [
    buildRecipeIngredient({ id: 'beetroot', name: 'Beetroot', quantity: 1300, unit: 'grams' }),
    buildRecipeIngredient({ id: 'egg', name: 'Egg', quantity: 0.5, unit: 'portions' }),
    buildRecipeIngredient({ id: 'bread', name: 'Bread', quantity: 1, unit: 'portions' }),
    buildRecipeIngredient({ id: 'salt', name: 'Salt', quantity: null, unit: null }),
  ],
  stepList: ['Chop the beetroot.\nKeep the juice.', 'Boil', 'Boil'],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const getItemTextList = (name: string): (string | null)[] =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);

describe('RecipeView', () => {
  it('shows the name, the ingredients with their amounts and the steps in order', () => {
    render(<RecipeView recipe={RECIPE} />, { wrapper: TestMessages });

    screen.getByRole('heading', { level: 1, name: 'Borscht' });
    expect(getItemTextList('Ingredients')).toEqual([
      'Beetroot1,300 g',
      'Egg0.5 portions',
      'Bread1 portion',
      'Salt',
    ]);
    expect(getItemTextList('Steps')).toEqual(RECIPE.stepList);
    expect(within(screen.getByRole('region', { name: 'Steps' })).getByRole('list').tagName).toBe(
      'OL',
    );
  });

  it.each([
    ['Ingredients', { ingredientList: [] }],
    ['Steps', { stepList: [] }],
  ])('leaves out the part “%s” when it is empty', (name, change) => {
    render(<RecipeView recipe={{ ...RECIPE, ...change }} />, { wrapper: TestMessages });

    expect(screen.queryByRole('heading', { name })).toBeNull();
    expect(screen.getByRole('list')).toBeDefined();
  });

  it('shows the yield and the calories of the ingredients, the whole and one measure', () => {
    const egg = buildRecipeIngredient({ id: 'egg', name: 'Egg', quantity: 2, unit: 'portions' });
    render(
      <RecipeView
        recipe={{
          ...RECIPE,
          ingredientList: [{ ...egg, measure: 'portion', caloriesPerMeasure: 80, calories: 160 }],
          yield: { quantity: 4, unit: 'portions' },
          calories: { wholeRecipe: 160, perMeasure: 40, measure: 'portion', problemList: [] },
        }}
      />,
      { wrapper: TestMessages },
    );

    expect(getItemTextList('Ingredients')).toEqual(['Egg2 portions160 kcal']);
    screen.getByText('4 portions');
    expect(screen.getByRole('region', { name: 'Calories' }).textContent).toBe(
      'CaloriesWhole recipe: 160 kcal40 kcal per portion',
    );
  });

  it('says what is missing for the calories', () => {
    render(
      <RecipeView
        recipe={{
          ...RECIPE,
          calories: { ...RECIPE.calories, problemList: ['noYield', 'ingredientWithoutCalories'] },
        }}
      />,
      { wrapper: TestMessages },
    );

    screen.getByText('No calories are known for: Beetroot, Egg, and Bread.');
    screen.getByText(/say how much comes out\.$/u);
    expect(screen.queryByRole('heading', { name: 'How much comes out' })).toBeNull();
  });
});

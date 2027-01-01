import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recipeCalories: {
    wholeRecipe: 'Whole recipe: {calories, number} kcal',
    perMeasure: {
      portion: '{calories, number} kcal per portion',
      hundredGrams: '{calories, number} kcal per 100 g',
    },
    problem: {
      noYield: 'To see the calories of one portion or of 100 g, say how much comes out.',
      noCountedIngredient: 'To see the calories, add an ingredient with calories and its amount.',
      ingredientWithoutCalories: 'No calories are known for: {names}.',
      tooManyCalories: 'The result is above {max, number} kcal. Check how much comes out.',
    },
  },
  recipesList: {
    addFirst: 'Write the first recipe',
    deleted: 'The recipe was deleted.',
    search: { label: 'Search recipes by name', placeholder: 'Search recipes…' },
    pagination: { previous: 'Previous page', next: 'Next page', info: 'Page {page} of {total}' },
    empty: {
      title: 'No recipes yet',
      description: 'Write a recipe down with its ingredients and steps, and cook from it later.',
    },
    noMatches: { title: 'No recipes found', description: 'No recipe has this text in its name.' },
    error: {
      title: 'The recipes could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

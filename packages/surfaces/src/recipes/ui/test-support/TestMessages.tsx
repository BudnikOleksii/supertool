import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recipeForm: {
    nameLabel: 'Name',
    namePlaceholder: 'e.g. Borscht',
    ingredients: {
      title: 'Ingredients',
      label: 'Ingredient {number}',
      quantityLabel: 'Amount',
      quantityOf: 'Amount of ingredient {number}',
      unitLabel: 'Unit',
      unitOf: 'Unit of ingredient {number}',
      unit: { grams: 'grams', portions: 'portions' },
      add: 'Add ingredient',
      limit: 'A recipe has at most {max} ingredients.',
      moveUp: 'Move ingredient {number} up',
      moveDown: 'Move ingredient {number} down',
      remove: 'Remove ingredient {number}',
    },
    steps: {
      title: 'Steps',
      label: 'Step {number}',
      add: 'Add step',
      limit: 'A recipe has at most {max} steps.',
      moveUp: 'Move step {number} up',
      moveDown: 'Move step {number} down',
      remove: 'Remove step {number}',
    },
    cancel: 'Cancel',
    submit: 'Save',
    errors: {
      nameRequired: 'Enter a name.',
      nameTooLong: 'Use at most {maxLength} characters.',
      quantityInvalid: {
        grams: 'Enter a whole number from {min, number} to {max, number}.',
        portions: 'Enter a number above 0 and up to {max, number}, with at most two decimals.',
      },
      stepTooLong: 'Use at most {maxLength, number} characters.',
      contentRequired: 'Add at least one ingredient or one step.',
      VALIDATION_ERROR: 'Check the values and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  recipeView: {
    saved: 'The recipe was saved.',
    ingredients: 'Ingredients',
    steps: 'Steps',
    quantity: {
      grams: '{quantity, number} g',
      portions: '{quantity, plural, one {# portion} other {# portions}}',
    },
  },
  recipesList: {
    addFirst: 'Write the first recipe',
    pagination: { previous: 'Previous page', next: 'Next page', info: 'Page {page} of {total}' },
    empty: {
      title: 'No recipes yet',
      description: 'Write a recipe down with its ingredients and steps, and cook from it later.',
    },
    error: {
      title: 'The recipes could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
  },
  recipesSurface: {
    list: { title: 'Recipes', add: 'New recipe' },
    new: { title: 'New recipe' },
    view: { title: 'Recipe' },
    notFound: {
      title: 'Recipe not found',
      description: 'It does not exist, or it belongs to another person.',
      back: 'All recipes',
    },
    error: {
      title: 'The recipe could not be loaded',
      description: 'Something went wrong. Please try again.',
      back: 'All recipes',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

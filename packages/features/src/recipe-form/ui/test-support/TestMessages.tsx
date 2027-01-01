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
      unit: {
        grams: 'grams',
        portions: 'portions',
      },
      add: 'Add ingredient',
      limit: 'A recipe has at most {max} ingredients.',
      moveUp: 'Move ingredient {number} up',
      moveDown: 'Move ingredient {number} down',
      remove: 'Remove ingredient {number}',
      suggestions: 'Items of your list',
      caloriesPerMeasure: {
        portion: '{calories, number} kcal per portion',
        hundredGrams: '{calories, number} kcal per 100 g',
      },
      calories: '{calories, number} kcal',
      notFollowed: 'It no longer follows your list of dishes.',
      unlink: 'Remove the link',
      unlinkOf: 'Remove the link of ingredient {number}',
      newProduct: 'New product',
      newProductOf: 'New product for ingredient {number}',
      listFailed:
        'Your dishes could not be loaded. You can type the ingredients, or reload the page to choose them from the list.',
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
      NOT_FOUND: 'This recipe no longer exists.',
      VALIDATION_ERROR: 'Check the values and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
      yieldInvalid: {
        grams: 'Enter a whole number from {min, number} to {max, number}.',
        portions: 'Enter a number above 0 and up to {max, number}, with at most two decimals.',
      },
      caloriesRequired: 'Enter the calories.',
      caloriesInvalid: 'Enter a whole number from {min, number} to {max, number}.',
      dishGone: 'This item is not in your list any more. Remove the link to keep the plain name.',
      dishOfRecipe:
        'This item has its own recipe now and cannot be an ingredient. Remove the link.',
      measureChanged:
        'The measure of this item was changed. Remove the link and choose the item again.',
      ingredientsRefused: 'The recipe was not saved. Check the marked ingredients.',
    },
    product: {
      title: 'New product',
      description: 'It is added to your list of dishes and chosen in the ingredient.',
      close: 'Close',
      nameLabel: 'Name',
      measureLabel: 'Measure',
      measure: {
        portion: 'Per portion',
        hundredGrams: 'Per 100 g',
      },
      caloriesLabel: 'Calories, kcal',
      cancel: 'Cancel',
      submit: 'Add',
    },
    yield: {
      title: 'How much comes out',
      quantityLabel: 'Yield',
      unitLabel: 'Unit',
      unitOf: 'Unit of the yield',
      hint: 'Optional. The number of portions, or the weight of the cooked food.',
    },
    calories: {
      title: 'Calories',
      unfinished: 'Check the ingredients and the yield to see the calories.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

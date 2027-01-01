import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  dishesSurface: { title: 'My dishes' },
  dishesManage: {
    add: 'Add dish',
    addFirst: 'Add the first dish',
    saved: 'The dish “{name}” was saved.',
    calories: {
      portion: '{calories, number} kcal per portion',
      hundredGrams: '{calories, number} kcal per 100 g',
    },
    actions: {
      edit: 'Edit “{name}”',
      delete: 'Delete “{name}”',
    },
    recipe: {
      link: 'From a recipe',
      open: 'From a recipe, open “{name}”',
      deleteHint: 'To delete the dish, delete its recipe first.',
      add: 'Add recipe',
      addFor: 'Add recipe for “{name}”',
      ingredientHint: 'It is an ingredient of a recipe, so it cannot have its own.',
    },
    search: {
      label: 'Search dishes by name',
      placeholder: 'Search dishes…',
    },
    pagination: {
      previous: 'Previous page',
      next: 'Next page',
      info: 'Page {page} of {total}',
    },
    empty: {
      title: 'No dishes yet',
      description: 'Add a dish once with its calories, and it stays in your list.',
    },
    noMatches: {
      title: 'No dishes found',
      description: 'No dish has this text in its name.',
    },
    error: {
      title: 'The dishes could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
    form: {
      createTitle: 'Add dish',
      editTitle: 'Edit dish',
      description: 'Enter the calories of one portion or of 100 g.',
      recipeDescription: 'The name changes in the dish and in its recipe.',
      close: 'Close',
      nameLabel: 'Name',
      namePlaceholder: 'e.g. Borscht',
      measureLabel: 'Measure',
      measure: {
        portion: 'Per portion',
        hundredGrams: 'Per 100 g',
      },
      caloriesLabel: 'Calories, kcal',
      caloriesPlaceholder: 'e.g. 250',
      recipeCalories: 'The calories come from the recipe and change with it.',
      cancel: 'Cancel',
      submit: 'Save',
    },
    delete: {
      title: 'Delete dish?',
      description: '“{name}” will be removed from your list. This action cannot be undone.',
      confirm: 'Delete',
      cancel: 'Cancel',
    },
    errors: {
      nameRequired: 'Enter a name.',
      nameTooLong: 'Use at most {maxLength} characters.',
      caloriesRequired: 'Enter the calories.',
      caloriesInvalid: 'Enter a whole number from {min, number} to {max, number}.',
      deleteRefused: 'This dish belongs to a recipe now. Delete the recipe first.',
      NOT_FOUND: 'This dish no longer exists.',
      CONFLICT: 'The calories of this dish now come from its recipe. Change them there.',
      VALIDATION_ERROR: 'Check the values and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  session: {
    expired: 'The session is over. <link>Sign in</link> again.',
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

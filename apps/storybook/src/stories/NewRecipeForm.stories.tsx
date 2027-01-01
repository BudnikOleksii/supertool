import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { NewRecipeForm } from '@supertool/features/src/recipe-form/ui/NewRecipeForm';
import { buildDish } from '@supertool/port-fakes/src/build-dish';

type Props = ComponentProps<typeof NewRecipeForm>;

const NAME_MAX_LENGTH = 100;
const DISH = buildDish({ id: 'borscht', name: 'Borscht', measure: 'portion', calories: 250 });
const BEETROOT = buildDish({ id: 'beetroot', name: 'Beetroot', measure: 'portion', calories: 310 });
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
    dish: {
      ready: 'This recipe is for the dish “{name}” of your list.',
      unavailable:
        'This dish cannot get a recipe: it no longer exists, has a recipe already, or is an ingredient of another one.',
      error: 'The dish could not be loaded. Reload the page to try again.',
      back: 'All dishes',
    },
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
      dishMissing: 'This dish no longer exists, so it cannot get a recipe.',
      dishHasRecipe: 'This dish has a recipe already.',
      dishIsIngredient: 'This dish is an ingredient of a recipe now, so it cannot have its own.',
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
      unfinished: 'Check the ingredients to see the calories.',
      dishChange: 'In your list of dishes: now {before}, after the save {after}.',
      perMeasure: {
        portion: '{calories, number} kcal per portion',
        hundredGrams: '{calories, number} kcal per 100 g',
      },
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const meta = {
  title: 'Features/NewRecipeForm',
  component: NewRecipeForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    recipeDish: { status: 'ready', dish: DISH },
    dishList: [DISH, BEETROOT],
    saveAction: fn<Props['saveAction']>(),
    addProductAction: fn<Props['addProductAction']>(),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(768px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof NewRecipeForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ForDish: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Ingredient 1'), 'bee');
    await userEvent.click(await screen.findByRole('option', { name: /^Beetroot/u }));
    await userEvent.type(canvas.getByLabelText('Amount of ingredient 1'), '1');
    await userEvent.type(canvas.getByLabelText('Yield'), '1');

    await expect(canvas.getByText(/now 250 kcal per portion/u)).toBeVisible();
  },
};

export const ForDishWithLongName: Story = {
  args: {
    recipeDish: { status: 'ready', dish: { ...DISH, name: 'W'.repeat(NAME_MAX_LENGTH) } },
  },
};

export const Unavailable: Story = { args: { recipeDish: { status: 'unavailable' } } };

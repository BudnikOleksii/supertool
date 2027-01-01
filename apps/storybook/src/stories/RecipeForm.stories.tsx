import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import { buildDish } from '@supertool/port-fakes/src/build-dish';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

type SaveRecipeAction = ComponentProps<typeof RecipeForm>['saveAction'];
type AddProductAction = ComponentProps<typeof RecipeForm>['addProductAction'];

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

const DISH_LIST = [
  buildDish({ id: 'beetroot', name: 'Beetroot', calories: 43 }),
  buildDish({ id: 'beef', name: 'Beef with a long name from the market near home', calories: 250 }),
  buildDish({ id: 'egg', name: 'Egg', measure: 'portion', calories: 80 }),
];
const LINKED_RECIPE = {
  id: 'recipe-1',
  name: 'Borscht',
  ingredientList: [
    buildRecipeIngredient({
      id: 'beetroot',
      name: 'Beetroot',
      quantity: 300,
      unit: 'grams',
      dishId: 'beetroot',
      measure: 'hundredGrams',
      caloriesPerMeasure: 43,
      calories: 129,
    }),
    buildRecipeIngredient({
      id: 'egg',
      name: 'Egg',
      quantity: 2,
      unit: 'portions',
      measure: 'portion',
      caloriesPerMeasure: 80,
      calories: 160,
    }),
    buildRecipeIngredient({ id: 'salt', name: 'Salt', quantity: null, unit: null }),
  ],
  stepList: ['Boil it for an hour.'],
  ...UNKNOWN_RECIPE_CALORIES,
  yield: { quantity: 4, unit: 'portions' as const },
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const meta = {
  title: 'Features/RecipeForm',
  component: RecipeForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    recipe: null,
    dishList: DISH_LIST,
    saveAction: fn<SaveRecipeAction>(),
    addProductAction: fn<AddProductAction>(),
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
} satisfies Meta<typeof RecipeForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NewRecipe: Story = {};

export const StoredRecipe: Story = {
  args: {
    recipe: {
      id: 'recipe-1',
      name: 'Borscht',
      ingredientList: [
        buildRecipeIngredient({ id: 'beetroot', name: 'Beetroot', quantity: 300, unit: 'grams' }),
        buildRecipeIngredient({ id: 'salt', name: 'Salt', quantity: null, unit: null }),
      ],
      stepList: ['Chop the beetroot.\nKeep the juice.', 'Boil it for an hour.'],
      ...UNKNOWN_RECIPE_CALORIES,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    },
  },
};

export const WithIngredients: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Ingredient 1'), 'Beetroot');
    await userEvent.type(canvas.getByLabelText('Amount of ingredient 1'), '300');
    await userEvent.click(canvas.getByRole('button', { name: 'Add ingredient' }));
    await expect(canvas.getByLabelText('Ingredient 2')).toHaveFocus();
    await userEvent.keyboard('Salt');
  },
};

export const FromTheList: Story = { args: { recipe: LINKED_RECIPE } };

export const Suggestions: Story = {
  parameters: {
    a11y: {
      config: {
        rules: [{ id: 'aria-hidden-focus', enabled: false }],
      },
    },
  },
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByLabelText('Ingredient 1'), 'bee');

    await screen.findByRole('option', { name: 'Beetroot 43 kcal per 100 g' });
  },
};

export const NewProduct: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Ingredient 1'), 'Milk');
    await userEvent.click(canvas.getByRole('button', { name: 'New product for ingredient 1' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'New product' }));
    await expect(dialog.getByLabelText('Name')).toHaveValue('Milk');
  },
};

export const RefusedIngredient: Story = {
  args: {
    recipe: LINKED_RECIPE,
    saveAction: fn<SaveRecipeAction>(async () => ({
      status: 'error',
      code: 'NOT_FOUND',
      ingredientProblemList: [{ index: 0, problem: 'dishGone' }],
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await canvas.findByText('The recipe was not saved. Check the marked ingredients.');
  },
};

export const WithoutTheList: Story = { args: { dishList: null } };

export const MovedStep: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Step 1'), 'Chop the beetroot.');
    await userEvent.click(canvas.getByRole('button', { name: 'Add step' }));
    await expect(canvas.getByLabelText('Step 2')).toHaveFocus();
    await userEvent.keyboard('Boil it for an hour.');
    await userEvent.click(canvas.getByRole('button', { name: 'Move step 2 up' }));

    await expect(canvas.getByLabelText('Step 1')).toHaveValue('Boil it for an hour.');
    await expect(canvas.getByRole('button', { name: 'Move step 1 down' })).toHaveFocus();
  },
};

export const WrongValues: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Amount of ingredient 1'), '1.5');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await canvas.findByText('Enter a whole number from 1 to 10,000.');
    await expect(canvas.getByLabelText('Name')).toHaveFocus();
    await expect(args.saveAction).not.toHaveBeenCalled();
  },
};

export const WithoutContent: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Name'), 'Borscht');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await canvas.findByText('Add at least one ingredient or one step.');
  },
};

export const FailedSave: Story = {
  args: {
    saveAction: fn<SaveRecipeAction>(async () => ({ status: 'error', code: 'UNKNOWN' })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Name'), 'Borscht');
    await userEvent.type(canvas.getByLabelText('Step 1'), 'Boil');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await canvas.findByText('Something went wrong. Please try again.');
    await expect(canvas.getByLabelText('Step 1')).toHaveValue('Boil');
  },
};

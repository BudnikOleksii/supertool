import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RecipeForm } from '@supertool/features/src/recipe-form/ui/RecipeForm';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

type SaveRecipeAction = ComponentProps<typeof RecipeForm>['saveAction'];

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
      NOT_FOUND: 'This recipe no longer exists.',
      VALIDATION_ERROR: 'Check the values and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const meta = {
  title: 'Features/RecipeForm',
  component: RecipeForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { recipe: null, saveAction: fn<SaveRecipeAction>() },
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

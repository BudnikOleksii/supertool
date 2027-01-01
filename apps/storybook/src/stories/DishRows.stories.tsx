import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { DishFormProvider } from '@supertool/features/src/dishes-manage/ui/DishFormProvider';
import { DishRows } from '@supertool/features/src/dishes-manage/ui/DishRows';

type DishRowsProps = ComponentProps<typeof DishRows>;
type Dish = DishRowsProps['dishList'][number];
type DishFormProviderProps = ComponentProps<typeof DishFormProvider>;

const MESSAGES = {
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

const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const PLACE = { search: undefined, page: 1 };
const LONG_NAME = 'Oatmeal with walnuts, honey and baked apples from the garden';

const buildDish = (
  override: Pick<Dish, 'id' | 'name' | 'measure' | 'calories'> & Partial<Dish>,
): Dish => ({
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

const createAction = fn<DishFormProviderProps['createAction']>();
const updateAction = fn<DishFormProviderProps['updateAction']>();

const meta = {
  title: 'Features/DishRows',
  component: DishRows,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    dishList: [
      buildDish({ id: 'borscht', name: 'Borscht', measure: 'portion', calories: 250 }),
      buildDish({ id: 'oatmeal', name: LONG_NAME, measure: 'portion', calories: 1200 }),
      buildDish({ id: 'cheese', name: 'Cheese', measure: 'hundredGrams', calories: 350 }),
    ],
    place: PLACE,
    deleteAction: fn<DishRowsProps['deleteAction']>(),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <DishFormProvider createAction={createAction} updateAction={updateAction} place={PLACE}>
          <div style={{ width: 'min(640px, calc(100vw - 32px))' }}>
            <Story />
          </div>
        </DishFormProvider>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof DishRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FromRecipes: Story = {
  args: {
    dishList: [
      buildDish({
        id: 'borscht',
        name: 'Borscht',
        measure: 'portion',
        calories: 250,
        recipeId: 'recipe-1',
        areCaloriesFromRecipe: true,
      }),
      buildDish({
        id: 'cheese',
        name: 'Cheese',
        measure: 'hundredGrams',
        calories: 350,
        isIngredient: true,
      }),
      buildDish({
        id: 'oatmeal',
        name: LONG_NAME,
        measure: 'portion',
        calories: 1200,
        recipeId: 'recipe-2',
      }),
    ],
  },
};

export const RecipeNameDialog: Story = {
  ...FromRecipes,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Edit “Borscht”' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit dish' }));
    await expect(dialog.getByRole('textbox')).toHaveValue('Borscht');
  },
};

export const EditDialog: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Edit “Cheese”' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit dish' }));
    await expect(dialog.getByLabelText('Name')).toHaveValue('Cheese');
  },
};

export const DeleteDialog: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete “Cheese”' }));

    await screen.findByRole('alertdialog', { name: 'Delete dish?' });
  },
};

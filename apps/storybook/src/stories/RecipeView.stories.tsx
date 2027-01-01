import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';

import { RecipeView } from '@supertool/features/src/recipe-view/ui/RecipeView';
import { buildRecipeIngredient } from '@supertool/port-fakes/src/build-recipe-ingredient';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

const MESSAGES = {
  recipeView: {
    saved: 'The recipe was saved.',
    ingredients: 'Ingredients',
    steps: 'Steps',
    quantity: {
      grams: '{quantity, number} g',
      portions: '{quantity, plural, one {# portion} other {# portions}}',
    },
  },
};
const NAME_MAX_LENGTH = 100;
const STEP_MAX_LENGTH = 1000;
const MANY_STEPS_COUNT = 12;

const RECIPE: ComponentProps<typeof RecipeView>['recipe'] = {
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

const meta = {
  title: 'Features/RecipeView',
  component: RecipeView,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { recipe: RECIPE },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(768px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof RecipeView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongTexts: Story = {
  args: {
    recipe: {
      ...RECIPE,
      name: 'W'.repeat(NAME_MAX_LENGTH),
      ingredientList: [
        buildRecipeIngredient({
          id: 'long',
          name: 'W'.repeat(NAME_MAX_LENGTH),
          quantity: 99.99,
          unit: 'portions',
        }),
      ],
      stepList: ['w'.repeat(STEP_MAX_LENGTH)],
    },
  },
};

export const ManySteps: Story = {
  args: {
    recipe: {
      ...RECIPE,
      stepList: Array.from({ length: MANY_STEPS_COUNT }, () => 'Stir the soup and wait a minute.'),
    },
  },
};

export const OnlyIngredients: Story = { args: { recipe: { ...RECIPE, stepList: [] } } };

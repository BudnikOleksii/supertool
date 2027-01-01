import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { RecipeRows } from '@supertool/features/src/recipes-list/ui/RecipeRows';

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
};
const NAME_MAX_LENGTH = 100;

const meta = {
  title: 'Features/RecipeRows',
  component: RecipeRows,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    recipeList: [
      { id: 'pie', name: 'Apple pie', calories: null, measure: null },
      { id: 'borscht', name: 'Borscht', calories: 250, measure: 'portion' },
      {
        id: 'long',
        name: 'W'.repeat(NAME_MAX_LENGTH),
        calories: 1200,
        measure: 'hundredGrams',
      },
    ],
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
} satisfies Meta<typeof RecipeRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

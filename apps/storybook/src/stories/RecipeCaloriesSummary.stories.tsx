import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { RecipeCaloriesSummary } from '@supertool/entities/src/recipe/ui/RecipeCaloriesSummary';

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

const meta = {
  title: 'Entities/RecipeCaloriesSummary',
  component: RecipeCaloriesSummary,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    calories: { wholeRecipe: 1000, perMeasure: 250, measure: 'portion', problemList: [] },
    nameWithoutCaloriesList: [],
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <Story />
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof RecipeCaloriesSummary>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Known: Story = {};

export const WithoutYield: Story = {
  args: {
    calories: { wholeRecipe: 1000, perMeasure: null, measure: null, problemList: ['noYield'] },
  },
};

export const MissingCalories: Story = {
  args: {
    calories: {
      wholeRecipe: null,
      perMeasure: null,
      measure: null,
      problemList: ['noYield', 'noCountedIngredient', 'ingredientWithoutCalories'],
    },
    nameWithoutCaloriesList: ['Cabbage', 'Beetroot'],
  },
};

export const TooManyCalories: Story = {
  args: {
    calories: {
      wholeRecipe: 20_000,
      perMeasure: null,
      measure: null,
      problemList: ['tooManyCalories'],
    },
  },
};

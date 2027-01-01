import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';
import { expect, within } from 'storybook/test';

import { RecipeSearch } from '@supertool/features/src/recipes-list/ui/RecipeSearch';

const MESSAGES = {
  recipesList: { search: { label: 'Search recipes by name', placeholder: 'Search recipes…' } },
};

const meta = {
  title: 'Features/RecipeSearch',
  component: RecipeSearch,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { search: undefined },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(768px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof RecipeSearch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSearch: Story = {
  args: { search: 'borscht' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText('Search recipes by name')).toHaveValue(
      'borscht',
    );
  },
};

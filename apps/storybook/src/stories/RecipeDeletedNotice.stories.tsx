import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { RecipeDeletedNotice } from '@supertool/features/src/recipes-list/ui/RecipeDeletedNotice';

const MESSAGES = { recipesList: { deleted: 'The recipe was deleted.' } };

const meta = {
  title: 'Features/RecipeDeletedNotice',
  component: RecipeDeletedNotice,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(768px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof RecipeDeletedNotice>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

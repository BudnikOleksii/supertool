import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecipeRows } from '@supertool/features/src/recipes-list/ui/RecipeRows';

const NAME_MAX_LENGTH = 100;

const meta = {
  title: 'Features/RecipeRows',
  component: RecipeRows,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    recipeList: [
      { id: 'pie', name: 'Apple pie' },
      { id: 'borscht', name: 'Borscht' },
      { id: 'long', name: 'W'.repeat(NAME_MAX_LENGTH) },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: 'min(768px, calc(100vw - 32px))' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RecipeRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

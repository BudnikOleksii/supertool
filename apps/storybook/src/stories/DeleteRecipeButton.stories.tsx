import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { DeleteRecipeButton } from '@supertool/features/src/recipe-delete/ui/DeleteRecipeButton';

type DeleteRecipeAction = ComponentProps<typeof DeleteRecipeButton>['deleteAction'];

const MESSAGES = {
  recipeDelete: {
    trigger: 'Delete',
    title: 'Delete recipe?',
    description: '“{name}” will be removed from your recipes. This action cannot be undone.',
    confirm: 'Delete',
    cancel: 'Cancel',
    errors: {
      UNKNOWN: 'Something went wrong. Please try again.',
    },
    descriptionWithDish:
      '“{name}” will be removed from your recipes. Its dish stays in your list of dishes. This action cannot be undone.',
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};
const NAME_MAX_LENGTH = 100;

const openDialog = async (canvasElement: HTMLElement): Promise<HTMLElement> => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete' }));

  return screen.findByRole('alertdialog');
};

const meta = {
  title: 'Features/DeleteRecipeButton',
  component: DeleteRecipeButton,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    recipe: { id: 'recipe-1', name: 'Borscht', dishId: 'dish-1' },
    deleteAction: fn<DeleteRecipeAction>(async () => ({ status: 'error', code: 'UNKNOWN' })),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <Story />
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof DeleteRecipeButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongName: Story = {
  args: { recipe: { id: 'recipe-1', name: 'W'.repeat(NAME_MAX_LENGTH), dishId: null } },
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
  },
};

export const FailedDeletion: Story = {
  play: async ({ args, canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));

    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }));

    await dialog.findByText('Something went wrong. Please try again.');
    await expect(args.deleteAction).toHaveBeenCalledOnce();
  },
};

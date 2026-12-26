import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { UnderlineLink } from '@supertool/ui/src/underline-link/UnderlineLink';

import { getRequiredElement } from '../get-required-element';

const DEFAULT_THEME = 'light';
const TRANSPARENT_COLOR = 'rgba(0, 0, 0, 0)';

const meta = {
  title: 'Primitives/UnderlineLink',
  component: UnderlineLink,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof UnderlineLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: 'View full report', href: '#report' },
};

export const AsButton: Story = {
  args: { children: 'Forgot password?', component: 'button', type: 'button' },
  play: async ({ canvasElement, globals }) => {
    const button = getRequiredElement(canvasElement, '[data-slot="underline-link"]');

    await expect(document.documentElement.dataset.theme).toBe(globals.theme || DEFAULT_THEME);
    await expect(getComputedStyle(button).backgroundColor).toBe(TRANSPARENT_COLOR);
  },
};

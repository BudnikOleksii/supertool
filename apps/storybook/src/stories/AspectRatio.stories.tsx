import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { AspectRatio } from '@supertool/ui/src/aspect-ratio/AspectRatio';

import { getRequiredElement } from '../get-required-element';

const meta = {
  title: 'Primitives/AspectRatio',
  component: AspectRatio,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof AspectRatio>;

export default meta;

type Story = StoryObj<typeof meta>;

const WIDESCREEN_WIDTH = 16;
const WIDESCREEN_HEIGHT = 9;
const PIXEL_TOLERANCE = 1;

const PLACEHOLDER_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  color: 'var(--on-secondary-container)',
  backgroundColor: 'var(--secondary-container)',
  fontFamily: 'var(--default-font-family)',
};

export const Widescreen: Story = {
  render: (args) => (
    <div style={{ width: 320 }}>
      <AspectRatio {...args}>
        <div style={PLACEHOLDER_STYLE}>16 / 9</div>
      </AspectRatio>
    </div>
  ),
};

export const Square: Story = {
  args: { ratio: 1 },
  render: (args) => (
    <div style={{ width: 200 }}>
      <AspectRatio {...args}>
        <div style={PLACEHOLDER_STYLE}>1 / 1</div>
      </AspectRatio>
    </div>
  ),
};

export const InvalidRatio: Story = {
  args: { ratio: 0 },
  render: (args) => (
    <div style={{ width: 320 }}>
      <AspectRatio {...args}>
        <div style={PLACEHOLDER_STYLE}>0 becomes 16 / 9</div>
      </AspectRatio>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { width, height } = getRequiredElement(
      canvasElement,
      '[data-slot="aspect-ratio"]',
    ).getBoundingClientRect();

    await expect(
      Math.abs(height - (width * WIDESCREEN_HEIGHT) / WIDESCREEN_WIDTH),
    ).toBeLessThanOrEqual(PIXEL_TOLERANCE);
  },
};

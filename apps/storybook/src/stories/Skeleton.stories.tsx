import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';

import { getRequiredElement } from '../get-required-element';

const SKELETON_SELECTOR = '[data-slot="skeleton"]';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const REDUCED_MOTION_SIZE = { width: 240, height: 16 };

const meta = {
  title: 'Primitives/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Line: Story = {
  args: { width: 240, height: 16 },
  play: async ({ canvasElement }) => {
    const { animationName, animationIterationCount } = getComputedStyle(
      getRequiredElement(canvasElement, SKELETON_SELECTOR),
    );

    await expect(animationName).not.toBe('none');
    await expect(animationIterationCount).toBe('infinite');
  },
};

export const Avatar: Story = {
  args: { width: 48, height: 48, style: { borderRadius: '50%' } },
};

export const Card: Story = {
  args: { width: 280, height: 120 },
};

export const ReducedMotion: Story = {
  tags: ['reduced-motion'],
  args: REDUCED_MOTION_SIZE,
  play: async ({ canvasElement }) => {
    await expect(globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);

    const skeleton = getRequiredElement(canvasElement, SKELETON_SELECTOR);
    const { animationName, backgroundColor, opacity } = getComputedStyle(skeleton);
    const { width, height } = skeleton.getBoundingClientRect();

    await expect(animationName).toBe('none');
    await expect(opacity).toBe('1');
    await expect(backgroundColor).not.toBe(TRANSPARENT);
    await expect({ width, height }).toEqual(REDUCED_MOTION_SIZE);
  },
};

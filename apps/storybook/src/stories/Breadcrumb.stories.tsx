import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, within } from 'storybook/test';

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@supertool/ui/src/breadcrumb/Breadcrumb';

import { getRequiredElement } from '../get-required-element';

const ELLIPSIS_LABEL = 'Skipped levels';
const ELLIPSIS_SIZE = 24;
const HIDDEN_TEXT_MAX_SIZE = 1;

const meta = {
  title: 'Primitives/Breadcrumb',
  component: Breadcrumb,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Breadcrumb>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">Home</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="/transactions">Transactions</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>June 2026</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
};

export const Collapsed: Story = {
  render: () => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">Home</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbEllipsis label={ELLIPSIS_LABEL} />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="/transactions">Transactions</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Details</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
  play: async ({ canvasElement }) => {
    const textBox = within(canvasElement).getByText(ELLIPSIS_LABEL).getBoundingClientRect();
    const ellipsisBox = getRequiredElement(
      canvasElement,
      '[data-slot="breadcrumb-ellipsis"]',
    ).getBoundingClientRect();

    await expect(textBox.width).toBeLessThanOrEqual(HIDDEN_TEXT_MAX_SIZE);
    await expect(textBox.height).toBeLessThanOrEqual(HIDDEN_TEXT_MAX_SIZE);
    await expect(ellipsisBox.width).toBe(ELLIPSIS_SIZE);
    await expect(ellipsisBox.height).toBe(ELLIPSIS_SIZE);
  },
};

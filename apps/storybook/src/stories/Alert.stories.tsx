import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, within } from 'storybook/test';

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';

import { getRequiredElement } from '../get-required-element';

const WHOLE_PIXEL_DIGITS = 0;

const meta = {
  title: 'Primitives/Alert',
  component: Alert,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Alert>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Alert>
      <AlertTitle>Heads up</AlertTitle>
      <AlertDescription>Your monthly budget is almost spent.</AlertDescription>
    </Alert>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const alertBox = canvas.getByRole('alert').getBoundingClientRect();
    const titleBox = canvas.getByText('Heads up').getBoundingClientRect();
    const descriptionBox = canvas
      .getByText('Your monthly budget is almost spent.')
      .getBoundingClientRect();

    await expect(descriptionBox.left).toBeCloseTo(titleBox.left, WHOLE_PIXEL_DIGITS);
    await expect(descriptionBox.top).toBeGreaterThanOrEqual(titleBox.bottom);
    await expect(titleBox.left - alertBox.left).toBeCloseTo(
      alertBox.right - titleBox.right,
      WHOLE_PIXEL_DIGITS,
    );
  },
};

export const Destructive: Story = {
  render: () => (
    <Alert variant="destructive">
      <AlertTitle>Payment failed</AlertTitle>
      <AlertDescription>We could not process the last transaction.</AlertDescription>
    </Alert>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Alert>
      <AlertTitle>Sync paused</AlertTitle>
      <AlertDescription>Reconnect to refresh your transactions.</AlertDescription>
      <AlertAction>
        <Button size="sm" variant="outline">
          Reconnect
        </Button>
      </AlertAction>
    </Alert>
  ),
};

export const WithIcon: Story = {
  render: () => (
    <Alert>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" />
        <path d="M10 6v5M10 14v.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <AlertTitle>Heads up</AlertTitle>
      <AlertDescription>Your monthly budget is almost spent.</AlertDescription>
    </Alert>
  ),
  play: async ({ canvasElement }) => {
    const iconBox = getRequiredElement(canvasElement, 'svg').getBoundingClientRect();
    const canvas = within(canvasElement);
    const titleBox = canvas.getByText('Heads up').getBoundingClientRect();
    const descriptionBox = canvas
      .getByText('Your monthly budget is almost spent.')
      .getBoundingClientRect();

    await expect(titleBox.left).toBeGreaterThan(iconBox.right);
    await expect(descriptionBox.left).toBeCloseTo(titleBox.left, WHOLE_PIXEL_DIGITS);
  },
};

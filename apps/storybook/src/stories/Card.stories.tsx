import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { Button } from '@supertool/ui/src/button/Button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { getRequiredElement } from '../get-required-element';

const WHOLE_PIXEL_DIGITS = 0;

const meta = {
  title: 'Primitives/Card',
  component: Card,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Card style={{ width: 360 }}>
      <CardHeader>
        <CardTitle>Monthly summary</CardTitle>
        <CardDescription>Your spending in June 2026</CardDescription>
      </CardHeader>
      <CardContent>
        <Typography variant="body-m">Total spent: $1,240.50 across 38 transactions.</Typography>
      </CardContent>
      <CardFooter>
        <Typography variant="body-s">Updated moments ago</Typography>
      </CardFooter>
    </Card>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Card style={{ width: 360 }}>
      <CardHeader>
        <CardTitle>Groceries</CardTitle>
        <CardDescription>Category budget</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm">
            Edit
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Typography variant="body-m">$420 of $600 used.</Typography>
      </CardContent>
    </Card>
  ),
};

export const WithActionInFragment: Story = {
  render: () => (
    <Card style={{ width: 360 }}>
      <CardHeader>
        <>
          <CardTitle>Groceries</CardTitle>
          <CardDescription>Category budget</CardDescription>
          <CardAction>
            <Button variant="ghost" size="sm">
              Edit
            </Button>
          </CardAction>
        </>
      </CardHeader>
      <CardContent>
        <Typography variant="body-m">$420 of $600 used.</Typography>
      </CardContent>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const header = getRequiredElement(canvasElement, '[data-slot="card-header"]');
    const headerBox = header.getBoundingClientRect();
    const titleBox = getRequiredElement(header, '[data-slot="card-title"]').getBoundingClientRect();
    const actionBox = getRequiredElement(
      header,
      '[data-slot="card-action"]',
    ).getBoundingClientRect();
    const { columnGap, paddingRight } = getComputedStyle(header);

    await expect(actionBox.left - titleBox.right).toBeCloseTo(
      Number.parseFloat(columnGap),
      WHOLE_PIXEL_DIGITS,
    );
    await expect(actionBox.top).toBeCloseTo(titleBox.top, WHOLE_PIXEL_DIGITS);
    await expect(headerBox.right - actionBox.right).toBeCloseTo(
      Number.parseFloat(paddingRight),
      WHOLE_PIXEL_DIGITS,
    );
  },
};

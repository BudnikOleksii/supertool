import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@supertool/ui/src/components/atoms/button/Button';

const meta = {
  title: 'Primitives/A11yProof',
  component: Button,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const UnnamedIconButton: Story = {
  render: () => <Button></Button>,
};

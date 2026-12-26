import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

import { screen, userEvent, within } from 'storybook/test';

import { Button } from '@supertool/ui/src/button/Button';
import { toast, Toaster } from '@supertool/ui/src/toaster/Toaster';

const meta = {
  title: 'Primitives/Toaster',
  component: Toaster,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Toaster>;

export default meta;

type Story = StoryObj<typeof meta>;

const resolveTheme = (theme: string): 'light' | 'dark' => (theme === 'dark' ? 'dark' : 'light');

interface ToasterDemoProps {
  theme: 'light' | 'dark';
}

const ToasterDemo: FC<ToasterDemoProps> = ({ theme }) => (
  <div style={{ display: 'flex', gap: 12 }}>
    <Toaster theme={theme} position="top-center" />
    <Button
      onClick={() => {
        toast.success('Transaction saved');
      }}
    >
      Show success
    </Button>
    <Button
      variant="outline"
      onClick={() => {
        toast.error('Could not save transaction');
      }}
    >
      Show error
    </Button>
  </div>
);

export const Default: Story = {
  render: (_args, { globals }) => <ToasterDemo theme={resolveTheme(globals.theme)} />,
};

export const WithToast: Story = {
  render: (_args, { globals }) => <ToasterDemo theme={resolveTheme(globals.theme)} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Show success' }));
    await screen.findByText('Transaction saved');
  },
};

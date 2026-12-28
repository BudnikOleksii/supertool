import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { TimePickerProps } from '@supertool/ui/src/time-picker/TimePicker';
import { TimePicker } from '@supertool/ui/src/time-picker/TimePicker';

const ControlledTimePicker: FC<TimePickerProps> = (args) => {
  const [value, setValue] = useState(args.value ?? '00:00');

  const handleChange = (nextValue: string) => {
    args.onChange?.(nextValue);
    setValue(nextValue);
  };

  return <TimePicker {...args} value={value} onChange={handleChange} />;
};

const meta = {
  title: 'Primitives/TimePicker',
  component: TimePicker,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { onChange: fn(), hoursLabel: 'Hours', minutesLabel: 'Minutes' },
} satisfies Meta<typeof TimePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <ControlledTimePicker {...args} />,
};

export const WithValue: Story = {
  args: { value: '09:45' },
  render: (args) => <ControlledTimePicker {...args} />,
};

export const Disabled: Story = {
  args: { value: '12:30', disabled: true },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.tab();
    await expect(canvas.getAllByRole('textbox')).not.toContain(document.activeElement);

    await userEvent.click(canvas.getByRole('textbox', { name: 'Hours' }));
    await userEvent.keyboard('5{ArrowUp}');
    await userEvent.click(canvas.getByRole('textbox', { name: 'Minutes' }));
    await userEvent.keyboard('5{ArrowUp}');
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

export const NotATime: Story = {
  args: { value: '12.5:30' },
  render: (args) => <ControlledTimePicker {...args} />,
};

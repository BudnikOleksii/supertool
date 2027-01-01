import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps, FC } from 'react';

import { useState } from 'react';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { Autocomplete } from '@supertool/ui/src/autocomplete/Autocomplete';
import { Field, FieldLabel } from '@supertool/ui/src/field/Field';

const AutocompleteField: FC<ComponentProps<typeof Autocomplete>> = (props) => {
  const { value, onValueChange, ...otherProps } = props;
  const [text, setText] = useState(value);

  return (
    <Field>
      <FieldLabel htmlFor="ingredient">Ingredient</FieldLabel>
      <Autocomplete
        {...otherProps}
        id="ingredient"
        value={text}
        onValueChange={(nextText) => {
          setText(nextText);
          onValueChange(nextText);
        }}
      />
    </Field>
  );
};

const meta = {
  title: 'Primitives/Autocomplete',
  component: Autocomplete,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    value: '',
    optionList: [
      { value: 'beetroot', label: 'Beetroot', description: '43 kcal per 100 g' },
      { value: 'beef', label: 'Beef', description: '250 kcal per 100 g' },
      { value: 'egg', label: 'Egg', description: '80 kcal per portion' },
    ],
    listLabel: 'Items of your list',
    onValueChange: fn(),
    onOptionSelect: fn(),
  },
  render: (args) => (
    <div style={{ width: 280 }}>
      <AutocompleteField {...args} />
    </div>
  ),
} satisfies Meta<typeof Autocomplete>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithError: Story = { args: { error: true } };

export const ChosenWithKeyboard: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole('combobox'), 'bee');
    await screen.findByRole('option', { name: 'Beef 250 kcal per 100 g' });
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    await expect(args.onOptionSelect).toHaveBeenCalledExactlyOnceWith('beef');
  },
};

export const Suggestions: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole('combobox'), 'bee');
    await screen.findByRole('option', { name: 'Beetroot 43 kcal per 100 g' });
  },
};

import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import type { SelectOption, SelectProps } from '@supertool/ui/src/select/Select';
import { Select } from '@supertool/ui/src/select/Select';

const OPTION_LIST: SelectOption[] = [
  { value: 'food', label: 'Food' },
  { value: 'transport', label: 'Transport' },
  { value: 'salary', label: 'Salary' },
];

const SHARED_BEGINNING =
  'Household supplies, repairs and everything else that is bought once a year for the flat';

const LONG_OPTION_LIST: SelectOption[] = [
  { value: 'kitchen', label: `${SHARED_BEGINNING} in the kitchen` },
  { value: 'bathroom', label: `${SHARED_BEGINNING} in the bathroom` },
  { value: 'word', label: 'Donaudampfschifffahrtsgesellschaftskapitaenskajuetenschluessel' },
  { value: 'food', label: 'Food' },
];

const TRIGGER_HEIGHT = 40;
const WINDOW_ORIGIN = 0;

const checkIsInside = (inner: DOMRect, outer: DOMRect): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;

const getTextBox = (element: Element): DOMRect => {
  const range = document.createRange();
  range.selectNodeContents(element);

  return range.getBoundingClientRect();
};

const getRequiredElement = (parent: Element, selector: string): Element => {
  const element = parent.querySelector(selector);

  if (element === null) {
    throw new TypeError(`No element matches ${selector}`);
  }

  return element;
};

const expectCutTriggerText = async (trigger: Element): Promise<void> => {
  const text = getRequiredElement(trigger, 'span');
  const icon = getRequiredElement(trigger, 'span:last-child');

  await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
  await expect(getComputedStyle(text).textOverflow).toBe('ellipsis');
  await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
    icon.getBoundingClientRect().left,
  );
  await expect(trigger.getBoundingClientRect().height).toBe(TRIGGER_HEIGHT);
};

const findOpenPopup = async (): Promise<HTMLElement> => {
  const listbox = await screen.findByRole('listbox');
  const popup = listbox.closest<HTMLElement>('[data-slot="select-content"]');

  if (popup === null) {
    throw new TypeError('The listbox is outside the popup');
  }

  await waitFor(async () => {
    const windowBox = new DOMRect(
      WINDOW_ORIGIN,
      WINDOW_ORIGIN,
      globalThis.innerWidth,
      globalThis.innerHeight,
    );
    await expect(checkIsInside(popup.getBoundingClientRect(), windowBox)).toBe(true);
  });

  return popup;
};

const expectRowsInsidePopup = async (popup: HTMLElement): Promise<void> => {
  const popupBox = popup.getBoundingClientRect();
  const checkMarkBox = getRequiredElement(popup, '[role="option"] svg').getBoundingClientRect();
  const rowList = within(popup)
    .getAllByRole('option')
    .map((row) => ({
      rowBox: row.getBoundingClientRect(),
      textBox: getTextBox(getRequiredElement(row, 'div, span')),
    }));

  await expect(rowList.filter(({ rowBox }) => !checkIsInside(rowBox, popupBox))).toEqual([]);
  await expect(rowList.filter(({ rowBox, textBox }) => !checkIsInside(textBox, rowBox))).toEqual(
    [],
  );
  await expect(rowList.filter(({ textBox }) => textBox.right > checkMarkBox.left)).toEqual([]);
};

const expectLongRowsWrapped = async (popup: HTMLElement): Promise<void> => {
  const { getAllByRole, getByRole } = within(popup);
  const shortRow = getByRole('option', { name: 'Food' });
  const shortHeight = shortRow.getBoundingClientRect().height;
  const longRowList = getAllByRole('option').filter((row) => row !== shortRow);

  await expect(
    longRowList.filter((row) => row.getBoundingClientRect().height <= shortHeight),
  ).toEqual([]);
};

const ControlledSelect = (args: SelectProps) => {
  const [value, setValue] = useState(args.value);

  const handleValueChange = (nextValue: string) => {
    args.onValueChange(nextValue);
    setValue(nextValue);
  };

  return <Select {...args} value={value} onValueChange={handleValueChange} />;
};

const meta = {
  title: 'Primitives/Select',
  component: Select,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: 'food',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    ariaLabel: 'Category',
  },
  render: (args) => <ControlledSelect {...args} />,
};

export const Open: Story = {
  args: {
    value: 'food',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    ariaLabel: 'Category',
  },
  parameters: {
    a11y: {
      config: {
        rules: [{ id: 'aria-hidden-focus', enabled: false }],
      },
    },
  },
  render: (args) => <ControlledSelect {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox', { name: 'Category' });

    await userEvent.click(trigger);
    await screen.findByRole('listbox');
  },
};

export const Error: Story = {
  args: {
    value: 'food',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    ariaLabel: 'Category',
    error: true,
  },
  render: (args) => <ControlledSelect {...args} />,
};

export const Disabled: Story = {
  args: {
    value: 'food',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    ariaLabel: 'Category',
    disabled: true,
  },
};

export const LongOptions: Story = {
  args: {
    value: 'kitchen',
    onValueChange: fn(),
    optionList: LONG_OPTION_LIST,
    ariaLabel: 'Category',
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: (args) => (
    <div style={{ width: 200 }}>
      <ControlledSelect {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox', { name: 'Category' });

    await expectCutTriggerText(trigger);
    await userEvent.click(trigger);
    const popup = await findOpenPopup();
    await expectRowsInsidePopup(popup);
    await expectLongRowsWrapped(popup);
  },
};

export const Empty: Story = {
  args: {
    value: '',
    onValueChange: fn(),
    optionList: [],
    ariaLabel: 'Category',
    placeholder: 'Select a category',
    emptyMessage: 'No categories yet',
  },
  render: (args) => <ControlledSelect {...args} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox', { name: 'Category' }));
    await screen.findByText('No categories yet');
  },
};

export const Placeholder: Story = {
  args: {
    value: '',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    ariaLabel: 'Category',
    placeholder: 'Select a category',
  },
  render: (args) => <ControlledSelect {...args} />,
};

export const UnknownValue: Story = {
  args: {
    value: 'removed',
    onValueChange: fn(),
    optionList: OPTION_LIST,
    placeholder: 'Select a category',
    unknownValueLabel: 'Unknown category',
  },
  render: (args) => (
    <div style={{ display: 'grid', gap: 16, width: 280 }}>
      <ControlledSelect {...args} ariaLabel="Unknown" />
      <ControlledSelect {...args} ariaLabel="Nothing chosen" value="" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const unknownStyle = getComputedStyle(canvas.getByText('Unknown category'));
    const placeholderStyle = getComputedStyle(canvas.getByText('Select a category'));

    await expect(unknownStyle.fontStyle).toBe('italic');
    await expect(placeholderStyle.fontStyle).toBe('normal');
    await expect(unknownStyle.color).not.toBe(placeholderStyle.color);
  },
};

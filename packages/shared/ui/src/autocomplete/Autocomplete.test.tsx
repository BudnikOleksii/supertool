import type { FC } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Autocomplete } from './Autocomplete';

const OPTION_LIST = [
  { value: 'egg', label: 'Egg', description: '80 kcal' },
  { value: 'eggplant', label: 'Eggplant' },
  { value: 'beetroot', label: 'Beetroot' },
];

const handleSelect = vi.fn<(value: string) => void>();

const TestField: FC = () => {
  const [value, setValue] = useState('');

  return (
    <Autocomplete
      value={value}
      optionList={OPTION_LIST}
      listLabel="Products"
      onValueChange={setValue}
      onOptionSelect={handleSelect}
    />
  );
};

const getInput = (): HTMLInputElement => screen.getByRole<HTMLInputElement>('combobox');

const type = (value: string): void => {
  fireEvent.input(getInput(), { target: { value }, inputType: 'insertText' });
};

const getOptionTextList = async (): Promise<(string | null)[]> => {
  const optionList = await screen.findAllByRole('option');

  return optionList.map(({ textContent }) => textContent);
};

beforeEach(() => {
  render(<TestField />);
  getInput().focus();
});

afterEach(() => {
  vi.resetAllMocks();
});

it('offers the matching options only after something was typed', async () => {
  expect(screen.queryByRole('listbox')).toBeNull();

  type('EGG');

  expect(await getOptionTextList()).toEqual(['Egg 80 kcal', 'Eggplant']);
  screen.getByRole('listbox', { name: 'Products' });
});

it('selects an option with the keyboard and leaves the text to its host', async () => {
  type('beet');
  await screen.findByRole('option');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(handleSelect).toHaveBeenCalledExactlyOnceWith('beetroot');
  expect(getInput().value).toBe('beet');
});

it('selects an option with a click', async () => {
  type('egg');
  fireEvent.click(await screen.findByRole('option', { name: 'Eggplant' }));

  expect(handleSelect).toHaveBeenCalledExactlyOnceWith('eggplant');
});

it('keeps a text that is no option, also after Escape', () => {
  type('salt');
  expect(getInput().getAttribute('aria-expanded')).toBe('false');

  fireEvent.keyDown(getInput(), { key: 'Escape' });
  fireEvent.keyDown(getInput(), { key: 'Escape' });
  fireEvent.blur(getInput());

  expect(getInput().value).toBe('salt');
  expect(handleSelect).not.toHaveBeenCalled();
});

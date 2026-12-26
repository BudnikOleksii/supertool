import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SelectOption } from './Select';

import { Select } from './Select';

const OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Ukrainian' },
];

const renderSelect = (value: string, optionList = OPTIONS) => {
  const handleValueChange = vi.fn();
  const buildSelect = (nextValue: string, nextOptionList: SelectOption[]) => (
    <Select
      value={nextValue}
      onValueChange={handleValueChange}
      optionList={nextOptionList}
      ariaLabel="Language"
      placeholder="Pick a language"
      unknownValueLabel="Unknown language"
    />
  );
  const { rerender } = render(buildSelect(value, optionList));

  return {
    handleValueChange,
    trigger: screen.getByRole('combobox', { name: 'Language' }),
    update: (nextValue: string, nextOptionList: SelectOption[]) => {
      rerender(buildSelect(nextValue, nextOptionList));
    },
  };
};

const expectUnknown = (trigger: HTMLElement): void => {
  expect(trigger.textContent).toContain('Unknown language');
  expect(trigger.hasAttribute('data-unknown')).toBe(true);
};

describe('Select', () => {
  it('renders the trigger with the selected value label', () => {
    render(<Select value="en" onValueChange={vi.fn()} optionList={OPTIONS} ariaLabel="Language" />);

    const trigger = screen.getByRole('combobox', { name: 'Language' });

    expect(trigger.textContent).toContain('English');
    expect(trigger.getAttribute('data-slot')).toBe('select-trigger');
  });

  it('opens a listbox with every option on click', () => {
    render(<Select value="en" onValueChange={vi.fn()} optionList={OPTIONS} ariaLabel="Language" />);
    const trigger = screen.getByRole('combobox', { name: 'Language' });

    fireEvent.click(trigger);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
    expect(screen.getByRole('option', { name: 'English' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('reports the picked option value', () => {
    const handleValueChange = vi.fn();
    render(
      <Select
        value="en"
        onValueChange={handleValueChange}
        optionList={OPTIONS}
        ariaLabel="Language"
      />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Language' }));
    const option = screen.getByRole('option', { name: 'Ukrainian' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(handleValueChange).toHaveBeenCalledWith('uk');
  });

  it('closes the listbox on Escape', () => {
    render(<Select value="en" onValueChange={vi.fn()} optionList={OPTIONS} ariaLabel="Language" />);
    const trigger = screen.getByRole('combobox', { name: 'Language' });

    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('marks the trigger invalid when error is set', () => {
    render(
      <Select value="en" onValueChange={vi.fn()} optionList={OPTIONS} ariaLabel="Language" error />,
    );

    expect(screen.getByRole('combobox', { name: 'Language' }).getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('renders in disabled state when disabled prop is true', () => {
    render(
      <Select
        value="en"
        onValueChange={vi.fn()}
        optionList={OPTIONS}
        ariaLabel="Language"
        disabled
      />,
    );

    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveProperty('disabled', true);
  });
});

describe('Select without options', () => {
  it('says in the popup that there are no options', () => {
    render(
      <Select
        value=""
        onValueChange={vi.fn()}
        optionList={[]}
        ariaLabel="Language"
        emptyMessage="No languages"
      />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Language' }));

    const message = screen.getByText('No languages');
    const listbox = screen.getByRole('listbox');
    expect(screen.queryByRole('option')).toBeNull();
    expect(listbox.contains(message)).toBe(false);
    expect(listbox.getAttribute('aria-describedby')).toBe(message.id);
  });

  it('does not show the text when there are options', () => {
    render(<Select value="en" onValueChange={vi.fn()} optionList={OPTIONS} ariaLabel="Language" />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Language' }));

    expect(screen.queryByText('No options')).toBeNull();
    expect(screen.getByRole('listbox').hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('Select with a value outside the options', () => {
  it('shows the unknown text and not the value', () => {
    const { trigger } = renderSelect('fr');

    expectUnknown(trigger);
    expect(trigger.textContent).not.toContain('fr');
    expect(trigger.textContent).not.toContain('Pick a language');
  });

  it('shows the placeholder for an empty value', () => {
    const { trigger } = renderSelect('');

    expect(trigger.textContent).toContain('Pick a language');
    expect(trigger.textContent).not.toContain('Unknown language');
    expect(trigger.hasAttribute('data-unknown')).toBe(false);
  });

  it('does not mark an option as chosen', () => {
    const { trigger } = renderSelect('fr');

    fireEvent.click(trigger);

    expect(
      screen.getAllByRole('option').map((option) => option.getAttribute('aria-selected')),
    ).toEqual(['false', 'false']);
  });

  it('keeps the value when the list is opened and closed', () => {
    const { handleValueChange, trigger } = renderSelect('fr');

    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(handleValueChange).not.toHaveBeenCalled();
    expectUnknown(trigger);
  });

  it('reports the option that the user picks', () => {
    const { handleValueChange, trigger } = renderSelect('fr');

    fireEvent.click(trigger);
    const option = screen.getByRole('option', { name: 'Ukrainian' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(handleValueChange).toHaveBeenCalledExactlyOnceWith('uk');
  });

  it('keeps a chosen value whose option leaves the open list', async () => {
    const { handleValueChange, trigger, update } = renderSelect('en');
    update('uk', OPTIONS);
    fireEvent.click(trigger);
    screen.getByRole('option', { name: 'Ukrainian' });

    update('uk', [{ value: 'en', label: 'English' }]);

    await waitFor(() => {
      expectUnknown(trigger);
    });
    expect(screen.queryByRole('option', { name: 'Ukrainian' })).toBeNull();
    expect(handleValueChange).not.toHaveBeenCalled();
  });

  it.each([
    ['a known', 'en'],
    ['an unknown', 'fr'],
  ])('picks by typing on the closed trigger from %s value', async (_name, value) => {
    const { handleValueChange, trigger } = renderSelect(value);
    act(() => {
      trigger.focus();
    });
    await waitFor(() => {
      expect(screen.getAllByRole('option', { hidden: true })).toHaveLength(OPTIONS.length);
    });

    fireEvent.keyDown(trigger, { key: 'u' });

    await waitFor(() => {
      expect(handleValueChange).toHaveBeenCalledExactlyOnceWith('uk');
    });
  });
});

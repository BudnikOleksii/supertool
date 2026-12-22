import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Select } from './Select';

const OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Ukrainian' },
];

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

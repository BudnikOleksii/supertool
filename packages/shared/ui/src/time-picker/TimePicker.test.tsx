import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TimePicker } from './TimePicker';

describe('TimePicker', () => {
  it('renders hours and minutes inputs with their labels', () => {
    render(<TimePicker hoursLabel="Hours" minutesLabel="Minutes" />);

    expect(screen.getByRole('textbox', { name: 'Hours' }).getAttribute('value')).toBe('00');
    expect(screen.getByRole('textbox', { name: 'Minutes' }).getAttribute('value')).toBe('00');
  });

  it('emits an HH:MM string when hours change', () => {
    const handleChange = vi.fn();
    render(<TimePicker value="00:30" onChange={handleChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Hours' }), { target: { value: '9' } });

    expect(handleChange).toHaveBeenCalledWith('09:30');
  });

  it('clamps out-of-range input to the maximum', () => {
    const handleChange = vi.fn();
    render(<TimePicker value="00:00" onChange={handleChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), {
      target: { value: '90' },
    });

    expect(handleChange).toHaveBeenCalledWith('00:59');
  });

  it.each([
    { value: '23:15', input: 'Hours', key: 'ArrowUp', expected: '00:15' },
    { value: '00:15', input: 'Hours', key: 'ArrowDown', expected: '23:15' },
    { value: '09:15', input: 'Hours', key: 'ArrowUp', expected: '10:15' },
    { value: '09:15', input: 'Hours', key: 'ArrowDown', expected: '08:15' },
    { value: '09:59', input: 'Minutes', key: 'ArrowUp', expected: '09:00' },
    { value: '09:00', input: 'Minutes', key: 'ArrowDown', expected: '09:59' },
    { value: '09:15', input: 'Minutes', key: 'ArrowUp', expected: '09:16' },
    { value: '09:15', input: 'Minutes', key: 'ArrowDown', expected: '09:14' },
  ])('reports $expected for $key in $input at $value', ({ value, input, key, expected }) => {
    const handleChange = vi.fn();
    render(<TimePicker value={value} onChange={handleChange} />);

    fireEvent.keyDown(screen.getByRole('textbox', { name: input }), { key });

    expect(handleChange.mock.calls).toEqual([[expected]]);
  });

  it.each([
    { value: '', hours: '00', minutes: '00', next: '01:00' },
    { value: 'abc', hours: '00', minutes: '00', next: '01:00' },
    { value: '12', hours: '12', minutes: '00', next: '13:00' },
    { value: 'ab:30', hours: '00', minutes: '30', next: '01:30' },
    { value: '12.5:30', hours: '00', minutes: '30', next: '01:30' },
    { value: '99:99', hours: '23', minutes: '59', next: '00:59' },
  ])('survives the value "$value", which is not a time', ({ value, hours, minutes, next }) => {
    const handleChange = vi.fn();
    render(<TimePicker value={value} onChange={handleChange} />);
    const hoursInput = screen.getByRole('textbox', { name: 'Hours' });

    expect(hoursInput.getAttribute('value')).toBe(hours);
    expect(screen.getByRole('textbox', { name: 'Minutes' }).getAttribute('value')).toBe(minutes);
    fireEvent.keyDown(hoursInput, { key: 'ArrowUp' });
    expect(handleChange.mock.calls).toEqual([[next]]);
  });

  it.each(['Hours', 'Minutes'])('ignores a fraction typed into %s', (name) => {
    const handleChange = vi.fn();
    render(<TimePicker value="09:30" onChange={handleChange} />);

    fireEvent.change(screen.getByRole('textbox', { name }), { target: { value: '1.5' } });

    expect(handleChange).not.toHaveBeenCalled();
  });

  it('disables both inputs', () => {
    render(<TimePicker value="12:30" disabled />);

    for (const input of screen.getAllByRole('textbox')) {
      expect(input.hasAttribute('disabled')).toBe(true);
    }
  });
});

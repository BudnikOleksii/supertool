import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DateField } from './DateField';

const BOUNDS = { min: '2000-01-01', max: '2026-12-31' };

const renderField = () => {
  const handleValueChange = vi.fn<(value: string | undefined) => void>();
  render(
    <DateField label="Date" value="2026-12-30" {...BOUNDS} onValueChange={handleValueChange} />,
  );

  return { field: screen.getByLabelText<HTMLInputElement>('Date'), handleValueChange };
};

describe('DateField', () => {
  it('reports a date in its bounds, and undefined when it is cleared', () => {
    const { field, handleValueChange } = renderField();

    fireEvent.change(field, { target: { value: '2026-11-05' } });
    fireEvent.change(field, { target: { value: '' } });

    expect(handleValueChange.mock.calls).toEqual([['2026-11-05'], [undefined]]);
  });

  it('keeps a date outside its bounds as a draft, and drops it when the focus leaves', () => {
    const { field, handleValueChange } = renderField();

    fireEvent.change(field, { target: { value: '0202-12-30' } });
    expect(field.value).toBe('0202-12-30');
    fireEvent.blur(field);

    expect(field.value).toBe('2026-12-30');
    expect(handleValueChange).not.toHaveBeenCalled();
  });
});

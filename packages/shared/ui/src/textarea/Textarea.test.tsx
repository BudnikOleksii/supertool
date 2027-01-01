import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Textarea } from './Textarea';

const ROW_COUNT = 3;

describe('Textarea', () => {
  it('forwards props, the ref and the class to the field of several lines', () => {
    const ref = vi.fn<(element: HTMLTextAreaElement | null) => void>();
    render(<Textarea ref={ref} aria-label="Step" rows={ROW_COUNT} className="custom" />);

    const field = screen.getByRole('textbox', { name: 'Step' });

    expect(ref).toHaveBeenCalledExactlyOnceWith(field);
    expect(field).toHaveProperty('rows', ROW_COUNT);
    expect(field.className).toContain('custom');
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });

  it('marks the field invalid when error is set', () => {
    render(<Textarea aria-label="Step" error />);

    expect(screen.getByRole('textbox', { name: 'Step' }).getAttribute('aria-invalid')).toBe('true');
  });
});

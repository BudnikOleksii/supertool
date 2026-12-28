import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('renders a checkbox role on a button', () => {
    render(<Checkbox aria-label="Accept" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.tagName).toBe('BUTTON');
    expect(checkbox.getAttribute('type')).toBe('button');
    expect(checkbox.getAttribute('data-slot')).toBe('checkbox');
  });

  it('toggles its checked state on click', () => {
    render(<Checkbox aria-label="Accept" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    expect(checkbox.hasAttribute('data-unchecked')).toBe(true);
    fireEvent.click(checkbox);
    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(checkbox.hasAttribute('data-checked')).toBe(true);
  });

  it('reports the next state to onCheckedChange when controlled', () => {
    const handleCheckedChange = vi.fn();
    render(<Checkbox aria-label="Accept" checked={false} onCheckedChange={handleCheckedChange} />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    fireEvent.click(checkbox);

    expect(handleCheckedChange).toHaveBeenCalledWith(true);
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
  });

  it('renders the controlled indeterminate state as mixed', () => {
    render(<Checkbox aria-label="Accept" checked="indeterminate" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.getAttribute('aria-checked')).toBe('mixed');
    expect(checkbox.hasAttribute('data-indeterminate')).toBe(true);
    expect(checkbox.hasAttribute('data-checked')).toBe(false);
  });

  it('leaves the uncontrolled indeterminate state checked after a click', () => {
    const handleCheckedChange = vi.fn();
    render(
      <Checkbox
        aria-label="Accept"
        defaultChecked="indeterminate"
        onCheckedChange={handleCheckedChange}
      />,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.getAttribute('aria-checked')).toBe('mixed');
    fireEvent.click(checkbox);

    expect(handleCheckedChange).toHaveBeenCalledWith(true);
    expect(checkbox.getAttribute('aria-checked')).toBe('true');
  });

  it('ignores clicks when disabled', () => {
    const handleCheckedChange = vi.fn();
    render(<Checkbox aria-label="Accept" disabled onCheckedChange={handleCheckedChange} />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    fireEvent.click(checkbox);

    expect(handleCheckedChange).not.toHaveBeenCalled();
    expect(checkbox.hasAttribute('disabled')).toBe(true);
    expect(checkbox.hasAttribute('data-disabled')).toBe(true);
  });

  it('marks the control invalid in the error state', () => {
    render(<Checkbox aria-label="Accept" error />);

    expect(screen.getByRole('checkbox', { name: 'Accept' }).getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('forwards the ref to the button', () => {
    const ref = { current: null };
    render(<Checkbox aria-label="Accept" ref={ref} />);

    expect(ref.current).toBe(screen.getByRole('checkbox', { name: 'Accept' }));
  });

  it('renders the child element as the checkbox with asChild', () => {
    render(
      <Checkbox asChild aria-label="Accept" className="outer">
        <span className="inner" />
      </Checkbox>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.tagName).toBe('SPAN');
    expect(checkbox.classList.contains('outer')).toBe(true);
    expect(checkbox.classList.contains('inner')).toBe(true);
  });

  it.each([
    { name: 'controlled', props: { checked: 'indeterminate' as const } },
    { name: 'uncontrolled', props: { defaultChecked: 'indeterminate' as const } },
  ])('stays indeterminate when disabled and $name', ({ props }) => {
    const handleCheckedChange = vi.fn();
    render(
      <Checkbox aria-label="Accept" disabled onCheckedChange={handleCheckedChange} {...props} />,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

    expect(checkbox.getAttribute('aria-checked')).toBe('mixed');
    expect(checkbox.hasAttribute('disabled')).toBe(true);
    fireEvent.click(checkbox);

    expect(checkbox.getAttribute('aria-checked')).toBe('mixed');
    expect(handleCheckedChange).not.toHaveBeenCalled();
  });
});

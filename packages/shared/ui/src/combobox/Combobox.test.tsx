import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Combobox } from './Combobox';

const OPTION_LIST = [
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Ukrainian' },
  { value: 'de', label: 'German' },
];

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

const pressOutside = () => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  fireEvent.pointerUp(document.body);
  fireEvent.mouseUp(document.body);
  fireEvent.click(document.body);
};

describe('Combobox', () => {
  it('renders a closed trigger showing the placeholder', () => {
    render(
      <Combobox optionList={OPTION_LIST} placeholder="Pick a language" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Pick a language');
  });

  it('filters the options by the search query when open', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search options' }), {
      target: { value: 'Eng' },
    });

    screen.getByRole('option', { name: 'English' });
    expect(screen.queryByRole('option', { name: 'Ukrainian' })).toBeNull();
  });

  it('selects an option on click and notifies the consumer', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'Ukrainian' }));

    expect(onValueChange).toHaveBeenCalledWith('uk');
  });

  it('ignores arrow navigation when the filtered list is empty', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const input = screen.getByRole('combobox', { name: 'Search options' });
    fireEvent.change(input, { target: { value: 'zzz' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.queryByRole('option')).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('supports keyboard navigation and selection', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const input = screen.getByRole('combobox', { name: 'Search options' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onValueChange).toHaveBeenCalledWith('en');
  });

  it('opens a labelled popup and focuses the search input', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));

    const input = screen.getByRole('combobox', { name: 'Search options' });
    const listbox = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(listbox.id);
    expect(screen.getByRole('combobox', { name: 'Search...' }).getAttribute('aria-controls')).toBe(
      listbox.id,
    );
    expect(screen.getByRole('dialog').getAttribute('data-slot')).toBe('combobox-content');
    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');
    act(() => {
      trigger.focus();
    });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search options' }), {
      key: 'Escape',
    });

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).toBeNull();
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it('does not open when disabled', () => {
    render(<Combobox optionList={OPTION_LIST} disabled onValueChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('keeps Tab inside the open popup', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const isNotPrevented = fireEvent.keyDown(
      screen.getByRole('combobox', { name: 'Search options' }),
      { key: 'Tab' },
    );

    expect(isNotPrevented).toBe(false);
    screen.getByRole('listbox');
  });

  it('closes on an outside press without moving focus back to the trigger', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');
    fireEvent.click(trigger);
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Search options');
    });
    pressOutside();

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).toBeNull();
    });
    expect(document.activeElement === trigger).toBe(false);
  });
});

describe('Combobox popup', () => {
  it('names the open popup after the search label', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));

    screen.getByRole('dialog', { name: 'Search options' });
  });
});

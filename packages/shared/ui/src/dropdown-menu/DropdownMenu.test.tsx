import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Button } from '../button/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './DropdownMenu';

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

const renderDropdownMenu = ({
  onEdit = vi.fn(),
  onThemeChange = vi.fn(),
}: {
  onEdit?: (event: Event) => void;
  onThemeChange?: (value: string) => void;
} = {}) =>
  render(
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">Open menu</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value="light" onValueChange={onThemeChange}>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
        <DropdownMenuItem disabled>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  );

const openMenu = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
};

const pressOutside = () => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  fireEvent.pointerUp(document.body);
  fireEvent.mouseUp(document.body);
  fireEvent.click(document.body);
};

describe('DropdownMenu', () => {
  it('renders a closed trigger on the child button', () => {
    renderDropdownMenu();

    const trigger = screen.getByRole('button', { name: 'Open menu' });

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('data-slot')).toBe('button');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens a menu with items, radio items, a label and a separator', () => {
    renderDropdownMenu();

    openMenu();

    const menu = screen.getByRole('menu');
    expect(menu.getAttribute('data-slot')).toBe('dropdown-menu-content');
    expect(screen.getByRole('button', { name: 'Open menu' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    screen.getByRole('menuitem', { name: 'Edit' });
    expect(screen.getByRole('menuitemradio', { name: 'Light' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('menuitemradio', { name: 'Dark' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(screen.getByText('Theme').getAttribute('data-slot')).toBe('dropdown-menu-label');
    screen.getByRole('separator');
  });

  it('opens from the keyboard with ArrowDown', () => {
    renderDropdownMenu();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Open menu' }), { key: 'ArrowDown' });

    screen.getByRole('menu');
  });

  it('marks a disabled item', () => {
    renderDropdownMenu();

    openMenu();

    expect(screen.getByRole('menuitem', { name: 'Delete' }).hasAttribute('data-disabled')).toBe(
      true,
    );
  });

  it('calls onSelect and closes when an item is chosen', async () => {
    const onEdit = vi.fn();
    renderDropdownMenu({ onEdit });

    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    expect(onEdit).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('stays open when onSelect prevents the default', () => {
    renderDropdownMenu({
      onEdit: (event) => {
        event.preventDefault();
      },
    });

    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    screen.getByRole('menu');
  });

  it('reports the chosen radio value and closes', async () => {
    const onThemeChange = vi.fn();
    renderDropdownMenu({ onThemeChange });

    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(onThemeChange).toHaveBeenCalledWith('dark');
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    renderDropdownMenu();

    const trigger = screen.getByRole('button', { name: 'Open menu' });
    act(() => {
      trigger.focus();
    });
    openMenu();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it('keeps Tab and Shift+Tab inside the open menu', () => {
    renderDropdownMenu();

    openMenu();
    const item = screen.getByRole('menuitem', { name: 'Edit' });
    const isTabNotPrevented = fireEvent.keyDown(item, { key: 'Tab' });
    const isShiftTabNotPrevented = fireEvent.keyDown(item, { key: 'Tab', shiftKey: true });

    expect(isTabNotPrevented).toBe(false);
    expect(isShiftTabNotPrevented).toBe(false);
    screen.getByRole('menu');
  });

  it('closes on an outside press without moving focus back to the trigger', async () => {
    renderDropdownMenu();

    const trigger = screen.getByRole('button', { name: 'Open menu' });
    openMenu();
    screen.getByRole('menu');
    pressOutside();

    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
    expect(document.activeElement === trigger).toBe(false);
  });
});

describe('DropdownMenuContent outside its provider', () => {
  it('fails with a named error when DropdownMenuContent is rendered outside DropdownMenu', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<DropdownMenuContent>Items</DropdownMenuContent>)).toThrow(
      'DropdownMenuClosedByOutsidePressContext is read outside its provider.',
    );
  });
});

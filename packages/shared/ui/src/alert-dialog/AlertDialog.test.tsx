import type { MouseEvent } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Button } from '../button/Button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './AlertDialog';

const OUTSIDE_PRESS_SETTLE_MS = 50;

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

const renderAlertDialog = ({
  onAction,
  onOpenChange,
}: {
  onAction?: (event: MouseEvent<HTMLButtonElement>) => void;
  onOpenChange?: (open: boolean) => void;
} = {}) =>
  render(
    <AlertDialog onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button>Delete account</Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this account?</AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <input aria-label="Confirmation" />
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="outline">Cancel</Button>
          </AlertDialogCancel>
          <AlertDialogAction onClick={onAction}>
            <Button variant="destructive">Delete</Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  );

const openAlertDialog = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
};

const pressOutside = () => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  fireEvent.pointerUp(document.body);
  fireEvent.mouseUp(document.body);
  fireEvent.click(document.body);
};

describe('AlertDialog', () => {
  it('opens a labelled alertdialog with title, description, and both actions', () => {
    renderAlertDialog();

    openAlertDialog();

    const dialog = screen.getByRole('alertdialog', { name: 'Delete this account?' });
    expect(dialog.getAttribute('data-slot')).toBe('alert-dialog-content');
    const description = screen.getByText('This action cannot be undone.');
    expect(dialog.getAttribute('aria-describedby')).toBe(description.id);
    expect(screen.getByText('Delete this account?').tagName).toBe('H2');
    screen.getByRole('button', { name: 'Cancel' });
    screen.getByRole('button', { name: 'Delete' });
  });

  it('moves focus to the cancel button when it opens', async () => {
    renderAlertDialog();

    openAlertDialog();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
    });
  });

  it('closes from cancel and returns focus to the trigger', async () => {
    const onOpenChange = vi.fn();
    renderAlertDialog({ onOpenChange });

    const trigger = screen.getByRole('button', { name: 'Delete account' });
    act(() => {
      trigger.focus();
    });
    openAlertDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it('closes on Escape', async () => {
    renderAlertDialog();

    openAlertDialog();
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  it('closes from the action by default', async () => {
    const onAction = vi.fn();
    renderAlertDialog({ onAction });

    openAlertDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onAction).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  it('stays open when the action handler prevents the default', () => {
    renderAlertDialog({
      onAction: (event) => {
        event.preventDefault();
      },
    });

    openAlertDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    screen.getByRole('alertdialog');
  });

  it('stays open on an outside press', async () => {
    renderAlertDialog();

    openAlertDialog();
    pressOutside();

    await new Promise((resolve) => {
      setTimeout(resolve, OUTSIDE_PRESS_SETTLE_MS);
    });
    screen.getByRole('alertdialog');
  });
});

describe('AlertDialogCancel outside its provider', () => {
  it('fails with a named error when AlertDialogCancel is rendered outside AlertDialogContent', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<AlertDialogCancel>Cancel</AlertDialogCancel>)).toThrow(
      'AlertDialogCancelRefContext is read outside its provider.',
    );
  });
});

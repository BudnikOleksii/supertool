import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from '../button/Button';
import { Dialog } from './Dialog';

const DIALOG_TRIGGER = <Button>Open settings</Button>;

const renderDialog = () => {
  render(
    <Dialog
      trigger={DIALOG_TRIGGER}
      title="Settings"
      description="Adjust your preferences"
      closeLabel="Close"
    >
      <p>Dialog body</p>
    </Dialog>,
  );
};

const openDialog = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
};

const pressOutside = () => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  fireEvent.pointerUp(document.body);
  fireEvent.mouseUp(document.body);
  fireEvent.click(document.body);
};

describe('Dialog', () => {
  it('stays closed until the trigger is activated', () => {
    renderDialog();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Open settings' }).getAttribute('aria-haspopup'),
    ).toBe('dialog');
  });

  it('opens on trigger interaction and renders its content', () => {
    renderDialog();

    openDialog();

    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content');
    expect(dialog.getAttribute('aria-describedby')).toBe(
      screen.getByText('Adjust your preferences').id,
    );
    expect(screen.getByText('Settings').getAttribute('data-slot')).toBe('dialog-title');
    screen.getByText('Dialog body');
  });

  it('moves focus into the dialog when it opens', async () => {
    renderDialog();

    openDialog();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
    });
  });

  it('closes from the close button and returns focus to the trigger', async () => {
    renderDialog();

    const trigger = screen.getByRole('button', { name: 'Open settings' });
    act(() => {
      trigger.focus();
    });
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it('closes on Escape', async () => {
    renderDialog();

    openDialog();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('closes on an outside press', async () => {
    renderDialog();

    openDialog();
    screen.getByRole('dialog');
    pressOutside();

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});

describe('Dialog controlled by its host', () => {
  it('needs no trigger, starts in the field of its host and only reports a close', async () => {
    const fieldRef = createRef<HTMLInputElement>();
    const handleOpenChange = vi.fn<(isOpen: boolean) => void>();
    const { rerender } = render(
      <Dialog
        open
        onOpenChange={handleOpenChange}
        initialFocusRef={fieldRef}
        title="Settings"
        description="Adjust your preferences"
        closeLabel="Close"
      >
        <input ref={fieldRef} aria-label="First field" />
      </Dialog>,
    );

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText('First field'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(handleOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    screen.getByRole('dialog');

    rerender(
      <Dialog open={false} title="Settings" description="" closeLabel="Close">
        <p>Dialog body</p>
      </Dialog>,
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});

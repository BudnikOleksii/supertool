import type { RenderResult } from '@testing-library/react';
import type { ComponentProps } from 'react';

import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TestMessages } from '../test-support/TestMessages';
import { ImportDropzone } from './ImportDropzone';

const FILE = new File(['[]'], 'transactions.json');
const MEDIUM_FILE_SIZE_BYTES = 1_500_000;
const THE_FILE = expect.objectContaining({ name: 'transactions.json' });

const onFileSelect = vi.fn<(file: File) => void>();
const onClear = vi.fn<() => void>();

const renderDropzone = (
  props: Partial<ComponentProps<typeof ImportDropzone>> = {},
  locale: ComponentProps<typeof TestMessages>['locale'] = 'en',
): RenderResult =>
  render(
    <ImportDropzone
      file={null}
      checkErrorKey={null}
      disabled={false}
      onFileSelect={onFileSelect}
      onClear={onClear}
      {...props}
    />,
    { wrapper: ({ children }) => <TestMessages locale={locale}>{children}</TestMessages> },
  );

interface FileDragResult {
  isBrowserDefaultPrevented: boolean;
  dropEffect: string;
}

const dragOverWith = (target: Element, type: string): FileDragResult => {
  const dataTransfer = { types: [type], dropEffect: 'copy' };
  const event = createEvent.dragOver(target, { dataTransfer });

  fireEvent(target, event);

  return {
    isBrowserDefaultPrevented: event.defaultPrevented,
    dropEffect: dataTransfer.dropEffect,
  };
};

const dropWith = (target: Element, type: string): boolean => {
  const event = createEvent.drop(target, { dataTransfer: { types: [type], files: [FILE] } });

  fireEvent(target, event);

  return event.defaultPrevented;
};

const getZone = (): HTMLElement => {
  const zone = screen
    .getByText('Drag and drop your file here')
    .closest<HTMLElement>('[data-drag-over]');

  if (!zone) {
    throw new Error('The dropzone is not on the page');
  }

  return zone;
};

afterEach(() => {
  vi.clearAllMocks();
});

describe('ImportDropzone: choosing a file', () => {
  it('offers a drop area, a browse button and a hint', () => {
    renderDropzone();

    screen.getByText('Drag and drop your file here');
    screen.getByRole('button', { name: 'Browse files' });
    screen.getByText('Accepted formats: .json, .csv — up to 5.2 MB');
  });

  it('takes a file from the file dialog', () => {
    renderDropzone();

    fireEvent.change(screen.getByLabelText('Upload file'), { target: { files: [FILE] } });

    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(THE_FILE);
  });

  it('shows the message of a rejected file', () => {
    renderDropzone({ checkErrorKey: 'fileTooLarge' });

    expect(screen.getByRole('alert').textContent).toBe(
      'The file is larger than 5.2\u00A0MB. Choose a smaller file.',
    );
  });

  it('shows the chosen file, which can be replaced or removed', () => {
    renderDropzone({ file: FILE });

    screen.getByText('transactions.json');
    screen.getByText('2 bytes');
    screen.getByRole('button', { name: 'Replace file' });
    expect(screen.queryByText('Drag and drop your file here')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove file' }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe('ImportDropzone: a size and its unit', () => {
  it.each([
    { locale: 'en', size: '5.2\u00A0MB' },
    { locale: 'uk', size: '5,2\u00A0МБ' },
  ] as const)('are joined by a no-break space in the hint in $locale', ({ locale, size }) => {
    renderDropzone({}, locale);

    expect(screen.getByText(/^Accepted formats/).textContent).toBe(
      `Accepted formats: .json, .csv — up to ${size}`,
    );
  });

  it.each([
    { locale: 'en', size: '1.5\u00A0MB' },
    { locale: 'uk', size: '1,5\u00A0МБ' },
  ] as const)('are joined by a no-break space next to the file name in $locale', (testCase) => {
    const file = new File([new Uint8Array(MEDIUM_FILE_SIZE_BYTES)], 'transactions.json');
    renderDropzone({ file }, testCase.locale);

    expect(screen.getByText('transactions.json').nextElementSibling?.textContent).toBe(
      testCase.size,
    );
  });
});

describe('ImportDropzone: dragging a file', () => {
  it('is highlighted while a file is over it', () => {
    renderDropzone();

    fireEvent.dragOver(getZone());
    expect(getZone().getAttribute('data-drag-over')).toBe('true');

    fireEvent.dragLeave(getZone());
    expect(getZone().getAttribute('data-drag-over')).toBe('false');
  });

  it('takes a dropped file', () => {
    renderDropzone();

    fireEvent.drop(getZone(), { dataTransfer: { files: [FILE] } });

    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(THE_FILE);
  });
});

describe('ImportDropzone: the edges of a drag', () => {
  it('stays highlighted while the pointer moves over what is inside it', () => {
    renderDropzone();
    const button = screen.getByRole('button', { name: 'Browse files' });

    fireEvent.dragEnter(getZone());
    fireEvent.dragOver(getZone());
    fireEvent.dragEnter(button);
    fireEvent(getZone(), new MouseEvent('dragleave', { bubbles: true, relatedTarget: null }));
    expect(getZone().getAttribute('data-drag-over')).toBe('true');

    fireEvent(button, new MouseEvent('dragleave', { bubbles: true, relatedTarget: null }));
    expect(getZone().getAttribute('data-drag-over')).toBe('false');
  });

  it('starts over after a drop', () => {
    renderDropzone();

    fireEvent.dragEnter(getZone());
    fireEvent.drop(getZone(), { dataTransfer: { files: [] } });
    fireEvent.dragEnter(getZone());
    fireEvent.dragOver(getZone());
    fireEvent.dragLeave(getZone());

    expect(getZone().getAttribute('data-drag-over')).toBe('false');
  });

  it('takes the first of several dropped files', () => {
    renderDropzone();

    fireEvent.drop(getZone(), {
      dataTransfer: { files: [FILE, new File(['[]'], 'second.json')] },
    });

    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(THE_FILE);
  });

  it('is no drop target while it is locked', () => {
    renderDropzone({ disabled: true });

    expect(dragOverWith(getZone(), 'Files').dropEffect).toBe('none');
    expect(getZone().getAttribute('data-drag-over')).toBe('false');
    expect(dropWith(getZone(), 'Files')).toBe(true);
    expect(onFileSelect).not.toHaveBeenCalled();
  });
});

describe('ImportDropzone: a file dropped next to it', () => {
  it('does not open in the browser', () => {
    renderDropzone({ file: FILE });

    expect(dragOverWith(document.body, 'Files')).toEqual({
      isBrowserDefaultPrevented: true,
      dropEffect: 'none',
    });
    expect(dropWith(document.body, 'Files')).toBe(true);
    expect(onFileSelect).not.toHaveBeenCalled();
  });

  it('leaves the zone itself a drop target', () => {
    renderDropzone();

    expect(dragOverWith(getZone(), 'Files')).toEqual({
      isBrowserDefaultPrevented: true,
      dropEffect: 'copy',
    });
  });

  it('leaves other drags alone', () => {
    renderDropzone();

    expect(dragOverWith(document.body, 'text/plain').isBrowserDefaultPrevented).toBe(false);
    expect(dropWith(document.body, 'text/plain')).toBe(false);
  });

  it('is up to the browser again when the zone is gone', () => {
    const { unmount } = renderDropzone();
    unmount();

    expect(dropWith(document.body, 'Files')).toBe(false);
  });
});

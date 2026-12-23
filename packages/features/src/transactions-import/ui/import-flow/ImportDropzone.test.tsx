import type { ComponentProps } from 'react';

import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithMessages } from '../test-support/render-with-messages';
import { ImportDropzone } from './ImportDropzone';

const FILE = new File(['[]'], 'transactions.json');

const onFileSelect = vi.fn<(file: File) => void>();
const onClear = vi.fn<() => void>();

const renderDropzone = (props: Partial<ComponentProps<typeof ImportDropzone>> = {}): void => {
  renderWithMessages(
    <ImportDropzone
      file={null}
      checkErrorKey={null}
      disabled={false}
      onFileSelect={onFileSelect}
      onClear={onClear}
      {...props}
    />,
  );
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
    screen.getByText('Accepted formats: .json, .csv — up to 5 MB');
  });

  it('takes a file from the file dialog', () => {
    renderDropzone();

    fireEvent.change(screen.getByLabelText('Upload file'), { target: { files: [FILE] } });

    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(FILE);
  });

  it('shows the message of a rejected file', () => {
    renderDropzone({ checkErrorKey: 'fileTooLarge' });

    expect(screen.getByRole('alert').textContent).toBe(
      'The file is larger than 5 MB. Choose a smaller file.',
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

    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(FILE);
  });
});

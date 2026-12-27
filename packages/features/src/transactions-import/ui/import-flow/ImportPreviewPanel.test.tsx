import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TransactionImportPreviewResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { TestMessages } from '../test-support/TestMessages';
import { ImportPreviewPanel } from './ImportPreviewPanel';

const PREVIEW: TransactionImportPreviewResponseDto = {
  totalRows: 10,
  newRows: 8,
  duplicateRows: 2,
  topLevelCategoriesToCreateList: ['Food', 'Travel'],
  childCategoriesToCreateList: ['Groceries'],
  nearDuplicateClusterList: [
    { normalizedKey: 'food', rawNameList: ['Food', 'food'], hasMixedScript: false },
  ],
  previewToken: 'preview-token',
};

const onExecute = vi.fn<() => void>();

const renderPanel = (props: Partial<ComponentProps<typeof ImportPreviewPanel>> = {}): void => {
  render(
    <ImportPreviewPanel
      preview={PREVIEW}
      isPending={false}
      disabled={false}
      onExecute={onExecute}
      {...props}
    />,
    { wrapper: TestMessages },
  );
};

describe('ImportPreviewPanel', () => {
  it('shows the counts, the new categories, the similar names and the hint', () => {
    renderPanel();

    [
      'Total rows: 10',
      'New rows: 8',
      'Duplicate rows: 2',
      'Categories to create',
      'Food',
      'Travel',
      'Subcategories to create',
      'Groceries',
      'Similar category names found',
      'These names look alike and will be created as separate categories:',
      'Food, food',
      'Rows that were imported before are recognized by their content.',
    ].forEach((text) => {
      screen.getByText(text);
    });
  });

  it('shows a name once for each category that gets it', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const nameList = ['Other', 'Groceries', 'Other'];

    renderPanel({ preview: { ...PREVIEW, childCategoriesToCreateList: nameList } });

    screen.getByText('Groceries');
    expect(screen.getAllByText('Other')).toHaveLength(
      nameList.filter((name) => name === 'Other').length,
    );
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('puts its headings right below the title of the page', () => {
    renderPanel();

    screen.getByRole('heading', { level: 2, name: 'Import preview' });
    screen.getByRole('heading', { level: 3, name: 'Similar category names found' });
  });

  it('leaves the empty blocks out', () => {
    renderPanel({
      preview: {
        ...PREVIEW,
        topLevelCategoriesToCreateList: [],
        childCategoriesToCreateList: [],
        nearDuplicateClusterList: [],
      },
    });

    expect(screen.queryByText('Categories to create')).toBeNull();
    expect(screen.queryByText('Subcategories to create')).toBeNull();
    expect(screen.queryByText('Similar category names found')).toBeNull();
  });

  it('starts the import', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Import 8 transactions' }));

    expect(onExecute).toHaveBeenCalledOnce();
  });

  it('cannot start the import while it is locked', () => {
    renderPanel({ isPending: true, disabled: true });

    expect(screen.getByRole('button', { name: 'Importing…' })).toHaveProperty('disabled', true);
  });

  it('keeps the text of its button when only its host locks it', () => {
    renderPanel({ disabled: true });

    expect(screen.getByRole('button', { name: 'Import 8 transactions' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('cannot start an import without new rows', () => {
    renderPanel({ preview: { ...PREVIEW, newRows: 0 } });

    expect(screen.getByRole('button', { name: 'Import 0 transactions' })).toHaveProperty(
      'disabled',
      true,
    );
  });
});

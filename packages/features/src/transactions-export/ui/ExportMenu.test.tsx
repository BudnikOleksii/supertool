import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { ExportTransactionsAction } from '../api/create-export-transactions-action';
import type { ExportFilterQuery } from '../model/export-filter-query';
import type { ExportResult } from '../model/export-result';

import { ExportMenu } from './ExportMenu';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const MESSAGES = {
  transactionsExport: {
    trigger: 'Export',
    loading: 'Exporting…',
    csv: 'As CSV',
    json: 'As JSON',
    truncated: 'Only {limit, number} transactions were exported.',
    errors: { UNKNOWN: 'The export failed.' },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};
const TRUNCATED_MESSAGE = 'Only 10,000 transactions were exported.';

const FILTERS: ExportFilterQuery = {
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  sortBy: 'date',
  sortOrder: 'desc',
};
const EXPORTED_FILE: ExportResult = {
  status: 'success',
  content: 'csv-body',
  fileName: 'transactions.csv',
  mimeType: 'text/csv',
  isTruncated: false,
};

const exportAction = vi.fn<ExportTransactionsAction>();
const downloadedNameList: string[] = [];
const createObjectURL = vi.fn<(file: Blob) => string>();

const renderMenu = (): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <ExportMenu exportAction={exportAction} filters={FILTERS} />
      <button type="button">Other</button>
    </NextIntlClientProvider>,
  );
};

const openMenu = (): void => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'ArrowDown' });
};

const runExport = async (itemName: string): Promise<void> => {
  openMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: itemName }));
  await screen.findByRole('button', { name: 'Export' });
};

const startHeldExport = async (): Promise<(result: ExportResult) => Promise<void>> => {
  const request = prepareDeferred<ExportResult>();
  exportAction.mockReturnValue(request.promise);
  renderMenu();
  openMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: 'As CSV' }));
  await vi.waitFor(() => {
    expect(screen.queryByRole('menu')).toBeNull();
  });
  const pendingButton = await screen.findByRole('button', { name: 'Exporting…' });
  act(() => {
    pendingButton.blur();
  });
  expect(document.activeElement).toBe(document.body);

  return async (result) => {
    await act(async () => {
      request.resolve(result);
      await request.promise;
    });
    await screen.findByRole('button', { name: 'Export' });
  };
};

describe('ExportMenu', () => {
  beforeEach(() => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      downloadedNameList.push(this.download);
    });
    createObjectURL.mockReset().mockReturnValue('blob:mock-url');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    exportAction.mockReset();
    downloadedNameList.length = 0;
  });

  it('offers CSV and JSON when opened', () => {
    renderMenu();
    openMenu();

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'As CSV',
      'As JSON',
    ]);
  });

  it.each([
    ['As CSV', 'csv'],
    ['As JSON', 'json'],
  ] as const)('downloads the current view on %s', async (itemName, format) => {
    exportAction.mockResolvedValue(EXPORTED_FILE);
    renderMenu();

    await runExport(itemName);

    expect(exportAction).toHaveBeenCalledExactlyOnceWith({ ...FILTERS, format });
    expect(downloadedNameList).toEqual(['transactions.csv']);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('puts the exported content and its type into the downloaded file', async () => {
    exportAction.mockResolvedValue(EXPORTED_FILE);
    renderMenu();

    await runExport('As CSV');

    const [file] = createObjectURL.mock.lastCall ?? [];
    await expect(file?.text()).resolves.toBe('csv-body');
    expect(file?.type).toBe('text/csv');
  });

  it('downloads a cut file and says that only its first part was exported', async () => {
    exportAction.mockResolvedValue({ ...EXPORTED_FILE, isTruncated: true });
    renderMenu();

    await runExport('As CSV');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(TRUNCATED_MESSAGE);
    expect(downloadedNameList).toEqual(['transactions.csv']);
  });

  it('removes the message of a cut file when the next export is complete', async () => {
    exportAction.mockResolvedValueOnce({ ...EXPORTED_FILE, isTruncated: true });
    exportAction.mockResolvedValueOnce(EXPORTED_FILE);
    renderMenu();

    await runExport('As CSV');
    await screen.findByText(TRUNCATED_MESSAGE);
    await runExport('As CSV');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['the message of the code', 'UNKNOWN', 'The export failed.'],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('shows %s and downloads nothing on an error', async (_name, code, text) => {
    exportAction.mockResolvedValue({ status: 'error', code });
    renderMenu();

    await runExport('As JSON');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(downloadedNameList).toEqual([]);
  });

  it.each([
    ['a finished', EXPORTED_FILE],
    ['a failed', { status: 'error', code: 'UNKNOWN' }],
  ] as const)('puts the focus back on the button after %s export', async (_name, result) => {
    const answerExport = await startHeldExport();

    await answerExport(result);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }));
  });

  it('leaves the focus where the user moved it during the export', async () => {
    const answerExport = await startHeldExport();
    const otherButton = screen.getByRole('button', { name: 'Other' });
    otherButton.focus();

    await answerExport(EXPORTED_FILE);

    expect(document.activeElement).toBe(otherButton);
  });
});

import type { RenderResult } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { ExecuteTransactionImportAction } from '../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../api/create-preview-transaction-import-action';

import { ImportFlow } from './ImportFlow';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const PREVIEW = {
  totalRows: 2,
  newRows: 2,
  duplicateRows: 0,
  topLevelCategoriesToCreateList: ['Food'],
  childCategoriesToCreateList: [],
  nearDuplicateClusterList: [],
  previewToken: 'preview-token',
};

const NEW_PREVIEW = {
  ...PREVIEW,
  newRows: 1,
  duplicateRows: 1,
  topLevelCategoriesToCreateList: [],
  previewToken: 'new-preview-token',
};

const OUTDATED_TITLE = 'The data changed after the preview, so nothing was imported.';
const OUTDATED_DESCRIPTION =
  'The preview now shows the current numbers. Check them before you import.';

const SESSION_TEXT = 'The session is over. Sign in again.';
const UNKNOWN_TEXT = 'Something went wrong. Please try again.';

const CALLS_WITH_NEW_PREVIEW = 2;

type PreviewState = Awaited<ReturnType<PreviewTransactionImportAction>>;
type ExecuteState = Awaited<ReturnType<ExecuteTransactionImportAction>>;

const REPORT: TransactionImportResponseDto = {
  inserted: 2,
  skippedDuplicates: 0,
  topLevelCategoriesCreated: 1,
  childCategoriesCreated: 0,
  nearDuplicateClusterList: [],
};

const FILE = new File(['[]'], 'transactions.json');

const previewAction = vi.fn<PreviewTransactionImportAction>();
const executeAction = vi.fn<ExecuteTransactionImportAction>();
const onImported = vi.fn<(report: TransactionImportResponseDto) => void>();
const onPendingChange = vi.fn<(isPending: boolean) => void>();

const buildFlow = (disabled: boolean): ReactElement => (
  <ImportFlow
    previewAction={previewAction}
    executeAction={executeAction}
    disabled={disabled}
    onPendingChange={onPendingChange}
    onImported={onImported}
  />
);

const renderFlow = ({ disabled = false }: { disabled?: boolean } = {}): RenderResult =>
  render(buildFlow(disabled), { wrapper: TestMessages });

const getSentFileName = (action: typeof previewAction | typeof executeAction): unknown => {
  const [formData] = action.mock.lastCall ?? [];

  const file = formData?.get('file');

  return file instanceof File ? file.name : file;
};

const getSentTokenList = (action: typeof previewAction | typeof executeAction): unknown[] =>
  action.mock.calls.map(([formData]) => formData.get('previewToken'));

const selectFile = (file: File): void => {
  fireEvent.change(screen.getByLabelText('Upload file'), { target: { files: [file] } });
};

const clickPreview = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
};

const runPreview = (): void => {
  selectFile(FILE);
  clickPreview();
};

const clickTwiceAtOnce = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    button.click();
    button.click();
  });
};

const findImportButton = async (): Promise<HTMLElement> =>
  screen.findByRole('button', { name: 'Import 2 transactions' });

const findNewImportButton = async (): Promise<HTMLElement> =>
  screen.findByRole('button', { name: 'Import 1 transaction' });

const startOutdatedImport = async (): Promise<RenderResult> => {
  previewAction.mockResolvedValueOnce({ status: 'success', preview: PREVIEW });
  executeAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
  const view = renderFlow();
  runPreview();
  fireEvent.click(await findImportButton());

  return view;
};

const startHeldImport = async (
  findButton = findNewImportButton,
): Promise<ReturnType<typeof prepareDeferred<ExecuteState>>> => {
  const execution = prepareDeferred<ExecuteState>();
  executeAction.mockReturnValue(execution.promise);
  fireEvent.click(await findButton());
  await screen.findByRole('button', { name: 'Importing…' });

  return execution;
};

const waitForNewPreviewRequest = async (): Promise<void> => {
  await vi.waitFor(() => {
    expect(previewAction).toHaveBeenCalledTimes(CALLS_WITH_NEW_PREVIEW);
  });
};

const expectLocked = (controlList: HTMLElement[]): void => {
  for (const control of controlList) {
    expect(control).toHaveProperty('disabled', true);
  }
};

const expectNoOutdatedMessage = (): void => {
  expect(screen.queryByText(OUTDATED_TITLE)).toBeNull();
  expect(screen.queryByText(OUTDATED_DESCRIPTION)).toBeNull();
};

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map((alert) => alert.textContent);

const showFailedPreview = async (): Promise<RenderResult> => {
  previewAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
  const view = renderFlow();
  runPreview();
  await screen.findByRole('button', { name: 'Preview import' });
  expect(getAlertTextList()).toEqual([SESSION_TEXT]);

  return view;
};

const showFailedImport = async (): Promise<RenderResult> => {
  previewAction.mockResolvedValueOnce({ status: 'success', preview: PREVIEW });
  executeAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
  const view = renderFlow();
  runPreview();
  fireEvent.click(await findImportButton());
  await screen.findByRole('alert');
  await findImportButton();
  expect(getAlertTextList()).toEqual([SESSION_TEXT]);

  return view;
};

const expectOnlyNewFailure = async (): Promise<void> => {
  await screen.findByText(UNKNOWN_TEXT);
  expect(getAlertTextList()).toEqual([UNKNOWN_TEXT]);
};

const holdNextPreview = (): ReturnType<typeof prepareDeferred<PreviewState>> => {
  const nextPreview = prepareDeferred<PreviewState>();
  previewAction.mockReturnValueOnce(nextPreview.promise);

  return nextPreview;
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('ImportFlow: the file', () => {
  it('shows only the dropzone before a file is selected', () => {
    renderFlow();

    screen.getByText('Drag and drop your file here');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('rejects an unsupported file with a message and offers no preview', () => {
    renderFlow();

    selectFile(new File(['x'], 'notes.txt'));

    screen.getByText('Unsupported file type.');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('checks a dropped file like a chosen one', () => {
    renderFlow();

    fireEvent.drop(screen.getByText('Drag and drop your file here'), {
      dataTransfer: { files: [new File(['x'], 'notes.txt')] },
    });

    screen.getByText('Unsupported file type.');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('forgets the preview when the file is removed', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();
    await findImportButton();

    fireEvent.click(screen.getByRole('button', { name: 'Remove file' }));

    expect(screen.queryByText('Import preview')).toBeNull();
    screen.getByText('Drag and drop your file here');
  });
});

describe('ImportFlow: the preview', () => {
  it('sends the chosen file and shows what the import will do', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();

    await screen.findByText('New rows: 2');
    expect(previewAction).toHaveBeenCalledOnce();
    expect(getSentFileName(previewAction)).toBe('transactions.json');
    expect(executeAction).not.toHaveBeenCalled();
  });

  it('shows the errors of the rows and allows a retry', async () => {
    previewAction.mockResolvedValue({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [{ rowNumber: 1, reason: 'INVALID_TYPE', message: 'The text of the API' }],
    });
    renderFlow();
    runPreview();

    await screen.findByText('Row 1: "Type" must be "Expense" or "Income"');
    await screen.findByRole('button', { name: 'Preview import' });
  });

  it('shows the general message and allows a retry when the action rejects', async () => {
    previewAction.mockRejectedValue(new Error('network failure'));
    renderFlow();
    runPreview();

    await screen.findByText('Something went wrong. Please try again.');
    await screen.findByRole('button', { name: 'Preview import' });
  });
});

describe('ImportFlow: the import', () => {
  it('shows the errors of the rows in the language of the user when the import is refused', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: [{ rowNumber: 4, reason: 'INVALID_DATE', message: 'The text of the API' }],
    });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    await screen.findByText(/^Row 4: "Date" must be a day that exists/u);
    expect(screen.queryByText('The text of the API')).toBeNull();
  });

  it('hands the report to its host', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledExactlyOnceWith(REPORT);
    });
    expect(getSentFileName(executeAction)).toBe('transactions.json');
  });

  it('sends the token of the preview, and no token with the preview itself', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledOnce();
    });
    expect(getSentTokenList(executeAction)).toEqual(['preview-token']);
    expect(getSentTokenList(previewAction)).toEqual([null]);
    expectNoOutdatedMessage();
  });

  it('disables the import button while the import runs', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    const finishList: (() => void)[] = [];
    executeAction.mockReturnValue(
      new Promise((resolve) => {
        finishList.push(() => {
          resolve({ status: 'success', report: REPORT });
        });
      }),
    );
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    const button = await screen.findByRole('button', { name: 'Importing…' });
    expect(button).toHaveProperty('disabled', true);

    finishList.forEach((finish) => {
      finish();
    });
    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledOnce();
    });
  });

  it.each([
    ['the action rejects', undefined, 'Something went wrong. Please try again.'],
    ['the session is over', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('keeps the preview and allows a retry when %s', async (_name, code, text) => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockImplementation(async () => {
      if (code === undefined) {
        throw new Error('network failure');
      }

      return { status: 'error', code };
    });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    screen.getByText('Import preview');
    await findImportButton();
    expect(onImported).not.toHaveBeenCalled();
  });
});

describe('ImportFlow: an out-of-date preview', () => {
  it('imports nothing and shows a new preview of the same file', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();

    await findNewImportButton();
    screen.getByText('New rows: 1');
    screen.getByText('Duplicate rows: 1');
    expect(getSentFileName(previewAction)).toBe('transactions.json');
    expect(getSentTokenList(previewAction)).toEqual([null, null]);
    expect(executeAction).toHaveBeenCalledOnce();
    expect(onImported).not.toHaveBeenCalled();
  });

  it('says why nothing was imported, without a new heading', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(`${OUTDATED_TITLE}${OUTDATED_DESCRIPTION}`);
    expect(within(alert).queryByRole('heading')).toBeNull();
  });

  it('imports with the token of the new preview after the user confirms it', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });

    fireEvent.click(await findNewImportButton());

    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledExactlyOnceWith(REPORT);
    });
    expect(getSentTokenList(executeAction)).toEqual(['preview-token', 'new-preview-token']);
  });

  it('cannot start the import when no new row is left', async () => {
    previewAction.mockResolvedValue({
      status: 'success',
      preview: { ...NEW_PREVIEW, newRows: 0, duplicateRows: 2 },
    });
    await startOutdatedImport();

    const button = await screen.findByRole('button', { name: 'Import 0 transactions' });
    expect(button).toHaveProperty('disabled', true);
    screen.getByText(OUTDATED_TITLE);
  });
});

describe('ImportFlow: the new preview fails', () => {
  it.each([
    [
      'the action rejects',
      async () => {
        throw new Error('network failure');
      },
      'Something went wrong. Please try again.',
    ],
    [
      'the session is over',
      async () => ({ status: 'error', code: 'UNAUTHORIZED' }) as const,
      'The session is over. Sign in again.',
    ],
  ])('removes the old preview when %s', async (_name, answer, text) => {
    previewAction.mockImplementation(answer);
    await startOutdatedImport();

    await screen.findByText(OUTDATED_TITLE);
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      OUTDATED_TITLE,
      text,
    ]);
    expect(screen.queryByText('Import preview')).toBeNull();
    const button = await screen.findByRole('button', { name: 'Preview import' });
    expect(button).toHaveProperty('disabled', false);
  });
});

describe('ImportFlow: the import and the new preview are one step', () => {
  it('stays locked until the new preview is shown', async () => {
    const newPreview = prepareDeferred<PreviewState>();
    previewAction.mockReturnValue(newPreview.promise);
    await startOutdatedImport();
    await waitForNewPreviewRequest();

    screen.getByText('New rows: 2');
    expectLocked([
      screen.getByRole('button', { name: 'Importing…' }),
      screen.getByRole('button', { name: 'Remove file' }),
      screen.getByRole('button', { name: 'Replace file' }),
      screen.getByLabelText('Upload file'),
    ]);

    newPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    expect(await findNewImportButton()).toHaveProperty('disabled', false);
  });

  it('sends nothing on a click before the new preview is shown', async () => {
    const newPreview = prepareDeferred<PreviewState>();
    previewAction.mockReturnValue(newPreview.promise);
    await startOutdatedImport();
    await waitForNewPreviewRequest();

    await clickTwiceAtOnce(screen.getByRole('button', { name: 'Importing…' }));

    expect(executeAction).toHaveBeenCalledOnce();
    expect(previewAction).toHaveBeenCalledTimes(CALLS_WITH_NEW_PREVIEW);
    newPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    await findNewImportButton();
  });

  it('tells its host once that it starts and once that it ends', async () => {
    const newPreview = prepareDeferred<PreviewState>();
    previewAction.mockReturnValue(newPreview.promise);
    await startOutdatedImport();
    await waitForNewPreviewRequest();
    const firstPreviewCallList = [[true], [false]];

    expect(onPendingChange.mock.calls).toEqual([...firstPreviewCallList, [true]]);

    newPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    await findNewImportButton();
    expect(onPendingChange.mock.calls).toEqual([...firstPreviewCallList, [true], [false]]);
  });
});

describe('ImportFlow: the message about an out-of-date preview', () => {
  it('goes away while the next import runs', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();
    const execution = await startHeldImport();

    expectNoOutdatedMessage();

    execution.resolve({ status: 'success', report: REPORT });
    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledOnce();
    });
  });

  it('comes back with another new preview when the data changes again', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();
    const execution = await startHeldImport();
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });

    execution.resolve({ status: 'error', code: 'CONFLICT' });

    await screen.findByText(OUTDATED_TITLE);
    await findImportButton();
    expect(onImported).not.toHaveBeenCalled();
  });

  it('goes away while a preview runs that the user started', async () => {
    const nextPreview = prepareDeferred<PreviewState>();
    previewAction.mockRejectedValue(new Error('network failure'));
    await startOutdatedImport();
    await screen.findByText(OUTDATED_TITLE);
    previewAction.mockReturnValue(nextPreview.promise);

    fireEvent.click(await screen.findByRole('button', { name: 'Preview import' }));

    await screen.findByRole('button', { name: 'Analyzing file…' });
    expectNoOutdatedMessage();

    nextPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    await findNewImportButton();
  });

  it.each([
    [
      'removed',
      () => {
        fireEvent.click(screen.getByRole('button', { name: 'Remove file' }));
      },
    ],
    [
      'replaced',
      () => {
        selectFile(new File(['[]'], 'other.json'));
      },
    ],
  ])('goes away when the file is %s', async (_name, changeFile) => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    await startOutdatedImport();
    await findNewImportButton();
    screen.getByText(OUTDATED_TITLE);

    changeFile();

    expectNoOutdatedMessage();
    expect(screen.queryByText('Import preview')).toBeNull();
  });
});

describe('ImportFlow: the message of a failed request', () => {
  it('goes away while the next preview runs, and only a new failure is shown', async () => {
    await showFailedPreview();
    const nextPreview = holdNextPreview();

    clickPreview();
    await screen.findByRole('button', { name: 'Analyzing file…' });
    expect(screen.queryByRole('alert')).toBeNull();

    nextPreview.resolve({ status: 'error', code: 'UNKNOWN' });
    await expectOnlyNewFailure();
  });

  it('goes away while the next import runs, and the preview stays', async () => {
    await showFailedImport();
    const execution = await startHeldImport(findImportButton);

    expect(screen.queryByRole('alert')).toBeNull();
    screen.getByText('Import preview');
    screen.getByText('New rows: 2');

    execution.resolve({ status: 'error', code: 'UNKNOWN' });
    await expectOnlyNewFailure();
    screen.getByText('Import preview');
  });

  it('of an import is not shown while the preview of another file runs', async () => {
    await showFailedImport();
    const nextPreview = holdNextPreview();

    selectFile(new File(['[]'], 'other.json'));
    clickPreview();
    await screen.findByRole('button', { name: 'Analyzing file…' });
    expect(screen.queryByRole('alert')).toBeNull();

    nextPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    await findNewImportButton();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('of an import does not come back when the next import is out of date', async () => {
    await showFailedImport();
    const nextPreview = holdNextPreview();
    executeAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });

    fireEvent.click(await findImportButton());
    await waitForNewPreviewRequest();
    screen.getByRole('button', { name: 'Importing…' });
    expect(screen.queryByRole('alert')).toBeNull();

    nextPreview.resolve({ status: 'error', code: 'UNKNOWN' });
    await screen.findByText(UNKNOWN_TEXT);
    expect(getAlertTextList()).toEqual([OUTDATED_TITLE, UNKNOWN_TEXT]);
  });
});

describe('ImportFlow: a request of its host', () => {
  it('removes the message of a failed preview and keeps the file', async () => {
    const { rerender } = await showFailedPreview();

    rerender(buildFlow(true));

    expect(getAlertTextList()).toEqual([]);
    screen.getByText('transactions.json');
    screen.getByRole('button', { name: 'Preview import' });
  });

  it('removes the message of a failed import and keeps the preview', async () => {
    const { rerender } = await showFailedImport();

    rerender(buildFlow(true));

    expect(getAlertTextList()).toEqual([]);
    screen.getByText('New rows: 2');
  });

  it('removes the message of an out-of-date preview and keeps the new preview', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: NEW_PREVIEW });
    const { rerender } = await startOutdatedImport();
    await findNewImportButton();
    screen.getByText(OUTDATED_TITLE);

    rerender(buildFlow(true));

    expectNoOutdatedMessage();
    screen.getByText('New rows: 1');
  });

  it('does not remove a message that comes while it runs, and not when it ends', async () => {
    const heldPreview = holdNextPreview();
    const { rerender } = renderFlow();
    runPreview();
    rerender(buildFlow(true));

    await act(async () => {
      heldPreview.resolve({ status: 'error', code: 'UNAUTHORIZED' });
      await heldPreview.promise;
    });
    expect(getAlertTextList()).toEqual([SESSION_TEXT]);

    rerender(buildFlow(true));
    expect(getAlertTextList()).toEqual([SESSION_TEXT]);

    rerender(buildFlow(false));
    expect(getAlertTextList()).toEqual([SESSION_TEXT]);
  });

  it('keeps the message of a refused file', () => {
    const { rerender } = renderFlow();
    selectFile(new File(['x'], 'notes.txt'));

    rerender(buildFlow(true));

    screen.getByText('Unsupported file type.');
  });
});

describe('ImportFlow: its host', () => {
  it('hears when a step starts and when it ends', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();

    expect(onPendingChange.mock.calls).toEqual([[true]]);
    await findImportButton();
    expect(onPendingChange.mock.calls).toEqual([[true], [false]]);
  });

  it('can lock every control', () => {
    renderFlow({ disabled: true });

    expect(screen.getByLabelText('Upload file')).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Browse files' })).toHaveProperty('disabled', true);
  });
});

describe('ImportFlow: two clicks at once', () => {
  it('starts one preview and one import', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderFlow();
    selectFile(FILE);

    await clickTwiceAtOnce(screen.getByRole('button', { name: 'Preview import' }));
    expect(previewAction).toHaveBeenCalledOnce();

    await clickTwiceAtOnce(await findImportButton());
    expect(executeAction).toHaveBeenCalledOnce();
    expect(onImported).toHaveBeenCalledOnce();
  });
});

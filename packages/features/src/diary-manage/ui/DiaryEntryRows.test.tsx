import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteEntryAction } from '../api/create-delete-entry-action';
import type { UpdateEntryAction } from '../api/create-update-entry-action';
import type { ChangeDiaryResult } from '../model/change-diary-result';

import { DiaryEntryRows } from './DiaryEntryRows';
import { buildEntry, RICE_ENTRY, SOUP_ENTRY } from './test-support/build-entry';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace }),
}));

const SHOWN_DAY = { date: '2026-12-31', isInAddress: false };
const DONE = { status: 'success', isDayOver: false } as const;
const OVER = { status: 'success', isDayOver: true } as const;
const GONE = { status: 'error', code: 'NOT_FOUND' } as const;
const GONE_TEXT = 'This entry no longer exists.';
const DAY_HREF = { pathname: '/diary', query: { date: SHOWN_DAY.date } };

const updateAction = vi.fn<UpdateEntryAction>();
const deleteAction = vi.fn<DeleteEntryAction>();

const renderRows = (): void => {
  render(
    <DiaryEntryRows
      entryList={[SOUP_ENTRY, RICE_ENTRY, buildEntry(), buildEntry({ id: 'none', name: null })]}
      shownDay={SHOWN_DAY}
      updateAction={updateAction}
      deleteAction={deleteAction}
    />,
    { wrapper: TestMessages },
  );
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const waitUntilClosed = async (role: 'dialog' | 'alertdialog'): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole(role)).toBeNull();
  });
};

const waitForButton = async (name: string): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(false);
  });
};

const waitUntilPending = async (name: string): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
  });
};

const startRequest = async (opener: string, submit: string): Promise<void> => {
  press(opener);
  press(submit);
  await waitUntilPending(submit);
};

const pressEscape = (role: 'dialog' | 'alertdialog'): void => {
  fireEvent.keyDown(screen.getByRole(role), { key: 'Escape' });
};

const prepareHeldAnswer = () => {
  const { promise, resolve } = prepareDeferred<ChangeDiaryResult>();
  updateAction.mockReturnValue(promise);
  deleteAction.mockReturnValue(promise);

  return async (result: ChangeDiaryResult): Promise<void> =>
    act(async () => {
      resolve(result);
      await promise;
    });
};

beforeEach(() => {
  updateAction.mockResolvedValue(DONE);
  deleteAction.mockResolvedValue(DONE);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the rows of a day', () => {
  it('show the quantity of a dish, and one-off food with or without a name', () => {
    renderRows();

    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Soup1.5 portions, 375 kcal',
      'Rice150 g, 195 kcal',
      'Apple80 kcal',
      'Food without a name80 kcal',
    ]);
  });
});

describe('a correction', () => {
  it.each([
    { label: 'Portions', stored: '1.5', value: '2,25', entry: SOUP_ENTRY },
    { label: 'Grams', stored: '150', value: '200', entry: RICE_ENTRY },
  ])('of a dish changes its $label', async ({ label, stored, value, entry }) => {
    renderRows();
    press(`Edit “${String(entry.name)}”`);
    expect(screen.getByLabelText<HTMLInputElement>(label).value).toBe(stored);
    type(label, value);
    press('Save');
    await waitUntilClosed('dialog');

    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: entry.id,
      change: { measure: entry.measure, values: { quantity: value.replace(',', '.') } },
      shownDay: SHOWN_DAY,
    });
  });

  it('of one-off food changes its calories and its name', async () => {
    renderRows();
    press('Edit “Food without a name”');
    type('Calories, kcal', '95');
    type('Name (optional)', 'Pear');
    press('Save');
    await waitUntilClosed('dialog');

    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: 'none',
      change: { measure: null, values: { calories: '95', name: 'Pear' } },
      shownDay: SHOWN_DAY,
    });
  });

  it.each([
    { dish: 'Soup', label: 'Portions', value: '', message: 'Enter the number of portions.' },
    {
      dish: 'Soup',
      label: 'Portions',
      value: '0',
      message: 'Enter a number more than 0 and at most 100, with at most two decimals.',
    },
    {
      dish: 'Rice',
      label: 'Grams',
      value: '1.5',
      message: 'Enter a whole number from 1 to 10,000.',
    },
  ])('says why $label "$value" is wrong', async ({ dish, label, value, message }) => {
    renderRows();
    press(`Edit “${dish}”`);
    type(label, value);
    press('Save');

    await screen.findByText(message);
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('keeps the typed value after a failure, and can be repeated', async () => {
    updateAction.mockResolvedValueOnce(GONE);
    renderRows();
    press('Edit “Soup”');
    type('Portions', '3');
    press('Save');
    await screen.findByText(GONE_TEXT);
    expect(screen.getByLabelText<HTMLInputElement>('Portions').value).toBe('3');

    await waitForButton('Save');
    press('Save');
    await waitUntilClosed('dialog');
  });

  it('stays on its day when midnight has passed', async () => {
    updateAction.mockResolvedValue(OVER);
    renderRows();
    press('Edit “Soup”');
    press('Save');
    await waitUntilClosed('dialog');

    expect(replace).toHaveBeenCalledExactlyOnceWith(DAY_HREF, { scroll: false });
  });
});

describe('a deletion', () => {
  it('asks first', async () => {
    renderRows();
    press('Delete “Soup”');
    screen.getByRole('alertdialog', { name: 'Delete entry?' });
    press('Cancel');
    await waitUntilClosed('alertdialog');

    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('says that it failed, can be repeated, and stays on the day after midnight', async () => {
    deleteAction.mockResolvedValueOnce(GONE).mockResolvedValueOnce(OVER);
    renderRows();
    press('Delete “Soup”');
    press('Delete');
    await screen.findByText(GONE_TEXT);
    await waitForButton('Delete');
    press('Delete');
    await waitUntilClosed('alertdialog');

    expect(deleteAction).toHaveBeenLastCalledWith({ id: SOUP_ENTRY.id, shownDay: SHOWN_DAY });
    expect(replace).toHaveBeenCalledExactlyOnceWith(DAY_HREF, { scroll: false });
  });
});

describe('a request that still runs', () => {
  it.each([
    { opener: 'Edit “Soup”', submit: 'Save', close: 'Close', role: 'dialog' },
    { opener: 'Delete “Soup”', submit: 'Delete', close: 'Cancel', role: 'alertdialog' },
  ] as const)(
    'keeps its $role open, so that a failure is shown',
    async ({ opener, submit, close, role }) => {
      const answer = prepareHeldAnswer();
      renderRows();
      await startRequest(opener, submit);

      pressEscape(role);
      press(close);
      await answer(GONE);

      expect(screen.getByRole(role).textContent).toContain(GONE_TEXT);
      await waitForButton(submit);
      pressEscape(role);
      await waitUntilClosed(role);
    },
  );
});

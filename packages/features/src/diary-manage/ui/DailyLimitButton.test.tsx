import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { SetDailyLimitAction } from '../api/create-set-daily-limit-action';
import type { ChangeDiaryResult } from '../model/change-diary-result';

import { DailyLimitButton } from './DailyLimitButton';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace }),
}));

const DATE = '2026-12-31';
const STORED_LIMIT = 1800;
const FAILURE = { status: 'error', code: 'UNKNOWN' } as const;
const FAILURE_TEXT = 'Something went wrong. Please try again.';
const setLimitAction = vi.fn<SetDailyLimitAction>();

const getLimit = () => screen.getByLabelText<HTMLInputElement>('Limit for a day, kcal');

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const openForm = (dailyLimit: number | null): void => {
  render(<DailyLimitButton dailyLimit={dailyLimit} date={DATE} setLimitAction={setLimitAction} />, {
    wrapper: TestMessages,
  });
  press(dailyLimit === null ? 'Set a daily limit' : 'Change the daily limit');
};

const save = (value: string): void => {
  fireEvent.change(getLimit(), { target: { value } });
  press('Save');
};

const waitUntilClosed = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
};

const waitUntilPending = async (isPending: boolean): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
      isPending,
    );
  });
};

const pressEscape = (): void => {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
};

beforeEach(() => {
  setLimitAction.mockResolvedValue({ status: 'success', isDayOver: false });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('DailyLimitButton', () => {
  it('sets the first limit, and suggests no number', async () => {
    openForm(null);
    expect([getLimit().value, getLimit().placeholder]).toEqual(['', '']);
    save(' 2000 ');
    await waitUntilClosed();

    expect(setLimitAction).toHaveBeenCalledExactlyOnceWith({
      values: { calories: '2000' },
      shownDate: DATE,
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it('starts a change with the limit in force', () => {
    openForm(STORED_LIMIT);

    expect(getLimit().value).toBe(String(STORED_LIMIT));
  });

  it('opens the new today when midnight has passed', async () => {
    setLimitAction.mockResolvedValue({ status: 'success', isDayOver: true });
    openForm(null);
    save('2000');
    await waitUntilClosed();

    expect(replace).toHaveBeenCalledExactlyOnceWith('/diary', { scroll: false });
  });

  it.each([
    ['', 'Enter the limit.'],
    ['0', 'Enter a whole number from 1 to 10,000.'],
    ['10001', 'Enter a whole number from 1 to 10,000.'],
    ['1.5', 'Enter a whole number from 1 to 10,000.'],
  ])('says why "%s" is wrong', async (value, message) => {
    openForm(null);
    save(value);

    await screen.findByText(message);
    expect(setLimitAction).not.toHaveBeenCalled();
  });

  it('keeps the typed value after a failure', async () => {
    setLimitAction.mockResolvedValue(FAILURE);
    openForm(STORED_LIMIT);
    save('2000');

    await screen.findByText(FAILURE_TEXT);
    expect(getLimit().value).toBe('2000');
  });

  it('stays open while the request runs, so that a failure is shown', async () => {
    const { promise, resolve } = prepareDeferred<ChangeDiaryResult>();
    setLimitAction.mockReturnValue(promise);
    openForm(null);
    save('2000');
    await waitUntilPending(true);
    pressEscape();
    press('Close');
    await act(async () => {
      resolve(FAILURE);
      await promise;
    });

    expect(screen.getByRole('dialog').textContent).toContain(FAILURE_TEXT);
  });
});

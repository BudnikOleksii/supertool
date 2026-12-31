import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { RecordFoodAction } from '../api/create-record-food-action';

import { RecordFoodForm } from './RecordFoodForm';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace }),
}));

type Result = Awaited<ReturnType<RecordFoodAction>>;

const SHOWN_DAY = { date: '2026-12-30', isInAddress: false };
const TOO_LONG_NAME = `${'a'.repeat(NAME_MAX_LENGTH)}a`;
const recordAction = vi.fn<RecordFoodAction>();

const getCalories = () => screen.getByLabelText<HTMLInputElement>('Calories, kcal');
const getName = () => screen.getByLabelText<HTMLInputElement>('Name (optional)');
const getSubmit = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Record' });

const renderForm = (): void => {
  render(
    <RecordFoodForm
      dishList={[]}
      shownDay={SHOWN_DAY}
      recordFoodAction={recordAction}
      recordDishAction={vi.fn()}
      recordNewDishAction={vi.fn()}
    />,
    { wrapper: TestMessages },
  );
};

const record = (calories: string, name = ''): void => {
  fireEvent.change(getCalories(), { target: { value: calories } });
  fireEvent.change(getName(), { target: { value: name } });
  fireEvent.click(getSubmit());
};

beforeEach(() => {
  recordAction.mockResolvedValue({ status: 'success', isDayOver: false });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecordFoodForm', () => {
  it('records food for the shown day, and is ready for the next one', async () => {
    renderForm();
    record('80', ' Apple ');

    await waitFor(() => {
      expect(getCalories().value).toBe('');
    });
    expect(recordAction).toHaveBeenCalledExactlyOnceWith({
      values: { calories: '80', name: 'Apple' },
      shownDay: SHOWN_DAY,
    });
    expect(getName().value).toBe('');
    expect(document.activeElement).toBe(getCalories());
    expect(replace).not.toHaveBeenCalled();
  });

  it('stays on its day when midnight has passed', async () => {
    recordAction.mockResolvedValue({ status: 'success', isDayOver: true });
    renderForm();
    record('80');

    await waitFor(() => {
      expect(replace).toHaveBeenCalledExactlyOnceWith(
        { pathname: '/diary', query: { date: '2026-12-30' } },
        { scroll: false },
      );
    });
  });

  it.each([
    ['', '', 'Enter the calories.'],
    ['10001', '', 'Enter a whole number from 0 to 10,000.'],
    ['80', TOO_LONG_NAME, 'Use at most 100 characters.'],
  ])('says why "%s" with the name "%s" is wrong', async (calories, name, message) => {
    renderForm();
    record(calories, name);

    await screen.findByText(message);
    expect(recordAction).not.toHaveBeenCalled();
  });

  it.each([
    ['an error', async (): Promise<Result> => ({ status: 'error', code: 'UNKNOWN' })],
    ['no answer', async (): Promise<Result> => Promise.reject(new TypeError('Lost'))],
  ])('keeps the typed values after %s', async (_name, answer) => {
    recordAction.mockImplementation(answer);
    renderForm();
    record('80', 'Apple');

    await screen.findByText('Something went wrong. Please try again.');
    expect(getCalories().value).toBe('80');
    expect(getName().value).toBe('Apple');
  });

  it('sends one request for a double click', async () => {
    const { promise, resolve } = prepareDeferred<Result>();
    recordAction.mockReturnValue(promise);
    renderForm();
    record('80');
    await waitFor(() => {
      expect(getSubmit().disabled).toBe(true);
    });
    fireEvent.click(getSubmit());

    await act(async () => {
      resolve({ status: 'success', isDayOver: false });
      await promise;
    });

    expect(recordAction).toHaveBeenCalledOnce();
  });
});

import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';
import type { ComboboxOption } from '@supertool/ui/src/combobox/Combobox';

import type { UpdateDefaultCurrencyAction } from '../api/create-update-default-currency-action';

import { CurrencyStep } from './CurrencyStep';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  useRouter: () => ({ replace }),
}));

interface ComboboxMockProps {
  optionList: ComboboxOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
}

vi.mock('@supertool/ui/src/combobox/Combobox', () => ({
  Combobox: ({ optionList, value, onValueChange, placeholder }: ComboboxMockProps) => (
    <select
      aria-label="Currency"
      value={value}
      onChange={(event) => {
        onValueChange(event.target.value);
      }}
    >
      <option value="">{placeholder}</option>
      {optionList.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

const updateCurrencyAction = vi.fn<UpdateDefaultCurrencyAction>();

const renderStep = (defaultCurrency?: string): void => {
  render(
    <CurrencyStep updateCurrencyAction={updateCurrencyAction} defaultCurrency={defaultCurrency} />,
    { wrapper: TestMessages },
  );
};

const submit = (currency?: string): void => {
  if (currency !== undefined) {
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: currency } });
  }

  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
};

const waitForDisabled = async (expected: boolean): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveProperty('disabled', expected);
  });
};

const waitForMessage = async (text: string): Promise<void> => {
  await waitFor(() => {
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([text]);
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CurrencyStep', () => {
  it('asks for a currency and saves nothing without one', async () => {
    renderStep();

    submit();

    await screen.findByText('Choose a currency to continue.');
    expect(updateCurrencyAction).not.toHaveBeenCalled();
  });

  it('shows the saved currency when the user comes back to the step', () => {
    renderStep('UAH');

    expect(screen.getByLabelText('Currency')).toHaveProperty('value', 'UAH');
  });

  it('saves the currency and opens the categories step', async () => {
    updateCurrencyAction.mockResolvedValue({ status: 'success' });
    renderStep();

    submit('USD');

    await waitFor(() => {
      expect(replace).toHaveBeenCalledExactlyOnceWith('/onboarding?step=categories');
    });
    expect(updateCurrencyAction).toHaveBeenCalledExactlyOnceWith('USD');
  });

  it.each([
    ['the session is over', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
    ['the API fails', 'UNKNOWN', 'Something went wrong. Please try again.'],
  ] as const)('stays on the step with the chosen currency when %s', async (_name, code, text) => {
    updateCurrencyAction.mockResolvedValue({ status: 'error', code });
    renderStep();

    submit('USD');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(screen.getByLabelText('Currency')).toHaveProperty('value', 'USD');
    expect(replace).not.toHaveBeenCalled();
  });

  it('can be sent once at a time', async () => {
    const saving = prepareDeferred<ActionState>();
    updateCurrencyAction.mockReturnValue(saving.promise);
    renderStep();

    submit('USD');
    await waitForDisabled(true);

    saving.resolve({ status: 'error', code: 'UNKNOWN' });
    await waitForDisabled(false);
  });
});

describe('CurrencyStep: the next try after a failure', () => {
  it('hides the old message while the new request runs', async () => {
    const saving = prepareDeferred<ActionState>();
    onTestFinished(async () => {
      await act(async () => {
        saving.resolve({ status: 'success' });
        await Promise.resolve();
      });
    });
    updateCurrencyAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNKNOWN' })
      .mockReturnValueOnce(saving.promise);
    renderStep();
    submit('USD');
    await screen.findByRole('alert');
    await waitForDisabled(false);

    submit();
    await waitForDisabled(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the message of the new failure', async () => {
    updateCurrencyAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' })
      .mockResolvedValueOnce({ status: 'error', code: 'UNKNOWN' });
    renderStep();
    submit('USD');
    await waitForMessage('The session is over. Sign in again.');
    await waitForDisabled(false);

    submit();

    await waitForMessage('Something went wrong. Please try again.');
    await waitForDisabled(false);
  });
});

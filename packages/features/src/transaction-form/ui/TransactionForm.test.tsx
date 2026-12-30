import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { CreateTransactionAction } from '../api/create-create-transaction-action';
import type { UpdateTransactionAction } from '../api/create-update-transaction-action';

import { TransactionForm } from './TransactionForm';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({
    href,
    children,
  }: Pick<ComponentProps<'a'>, 'children'> & {
    href: string | { pathname: string; query: Record<string, string> };
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
      }
    >
      {children}
    </a>
  ),
}));

const MESSAGES = {
  transactionForm: {
    typeLabel: 'Type',
    typeIncome: 'Income',
    typeExpense: 'Expense',
    amountLabel: 'Amount',
    amountPlaceholder: '0.00',
    currencyLabel: 'Currency',
    currencyPlaceholder: 'Select a currency',
    currencySearchLabel: 'Search currencies',
    currencyEmptyMessage: 'No currencies found',
    categoryLabel: 'Category',
    dateLabel: 'Date',
    noteLabel: 'Note',
    notePlaceholder: 'Optional note',
    cancel: 'Cancel',
    submit: 'Add transaction',
    save: 'Save changes',
    errors: {
      amountInvalid: 'Enter a positive amount.',
      currencyInvalid: 'Choose a valid currency.',
      categoryRequired: 'Choose a category.',
      dateInvalid: 'Enter a valid date.',
      dateOutOfRange: 'Enter a date from January 2000.',
      NOT_FOUND: 'It could not be found.',
      UNKNOWN: 'Something went wrong.',
    },
  },
  category: { picker: { placeholder: 'Select a category' } },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};
const VIEW = {
  type: 'expense',
  categoryId: 'food',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;

const LIST_QUERY = { period: '2025-02', page: '3', ...VIEW };

const ACCEPTED_AMOUNT_LIST = ['12,5', '12,50', '12.5'];
const REFUSED_AMOUNT_LIST = ['1,234.50', '1.234,50', '1,2,3', '1,234'];

const createAction = vi.fn<CreateTransactionAction>();
const updateAction = vi.fn<UpdateTransactionAction>();

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const buildCategory = (
  override: Partial<CategoryResponseDto> & Pick<CategoryResponseDto, 'id' | 'name' | 'type'>,
): CategoryResponseDto => ({
  parentId: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

const CATEGORY_LIST: CategoryResponseDto[] = [
  buildCategory({ id: 'food', name: 'Food', type: 'expense' }),
  buildCategory({ id: 'salary', name: 'Salary', type: 'income' }),
];

const EXISTING_TRANSACTION: TransactionResponseDto = {
  id: 'transaction-1',
  date: '2025-02-03',
  type: 'expense',
  amount: '1234.56',
  currency: 'UAH',
  note: 'Groceries',
  categoryId: 'food',
  categoryName: 'Food',
  categoryParentName: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

const renderForm = (form: ReactElement, locale = 'en'): void => {
  render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES}>
      {form}
    </NextIntlClientProvider>,
  );
};

const renderCreateForm = (locale?: string): void => {
  renderForm(
    <TransactionForm
      createAction={createAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency="USD"
      view={VIEW}
      listQuery={LIST_QUERY}
    />,
    locale,
  );
};

const renderCopyForm = (): void => {
  renderForm(
    <TransactionForm
      createAction={createAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={null}
      view={VIEW}
      listQuery={LIST_QUERY}
      copyFrom={EXISTING_TRANSACTION}
    />,
  );
};

const renderEditForm = (locale?: string): void => {
  renderForm(
    <TransactionForm
      updateAction={updateAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={null}
      view={VIEW}
      listQuery={LIST_QUERY}
      transaction={EXISTING_TRANSACTION}
    />,
    locale,
  );
};

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const waitForSubmitButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveProperty(
      'disabled',
      isDisabled,
    );
  });
};

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map(({ textContent }) => textContent);

const submitAndWaitForMessage = async (text: string): Promise<void> => {
  clickButton('Save changes');
  await screen.findByText(text);
  await waitForSubmitButton({ isDisabled: false });
  expect(getAlertTextList()).toEqual([text]);
};

const submitAndHoldRequest = async (): Promise<(answer: ActionState) => Promise<void>> => {
  const request = prepareDeferred<ActionState>();
  const answerRequest = async (answer: ActionState): Promise<void> => {
    await act(async () => {
      request.resolve(answer);
      await request.promise;
    });
  };
  onTestFinished(async () => {
    await answerRequest({ status: 'success' });
  });
  updateAction.mockReturnValueOnce(request.promise);
  clickButton('Save changes');
  await waitForSubmitButton({ isDisabled: true });

  return answerRequest;
};

const getInputValue = (label: string): string =>
  screen.getByLabelText<HTMLInputElement>(label).value;

const openCategoryPicker = (): void => {
  clickButton('Category');
};

const expectCategoryOptions = (presentName: string, absentName: string): void => {
  screen.getByRole('option', { name: presentName });
  expect(screen.queryByRole('option', { name: absentName })).toBeNull();
};

const typeAmount = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value } });
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('TransactionForm', () => {
  it('surfaces the localized amount error and does not submit an invalid form', async () => {
    renderCreateForm();

    clickButton('Add transaction');

    await screen.findByText('Enter a positive amount.');
    expect(createAction).not.toHaveBeenCalled();
  });

  it('rejects a new transaction dated after December of next year', async () => {
    renderCopyForm();

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2205-03-25' } });
    clickButton('Add transaction');

    await screen.findByText('Enter a date from January 2000.');
    expect(createAction).not.toHaveBeenCalled();
  });

  it('rejects an edited transaction dated before January 2000 and keeps the values', async () => {
    renderEditForm();

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '1999-12-31' } });
    clickButton('Save changes');

    await screen.findByText('Enter a date from January 2000.');
    expect(getInputValue('Date')).toBe('1999-12-31');
    expect(getInputValue('Amount')).toBe('1234.56');
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('re-scopes the category options to the selected type and clears an invalid selection', async () => {
    renderCreateForm();

    openCategoryPicker();
    expectCategoryOptions('Food', 'Salary');

    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    expect(screen.getByRole('button', { name: 'Category' }).textContent).toContain('Food');

    clickButton('Income');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Category' }).textContent).toContain(
        'Select a category',
      );
    });

    openCategoryPicker();
    expectCategoryOptions('Salary', 'Food');
  });

  it('disables the submit button until the create action has answered', async () => {
    const answerTarget = new EventTarget();
    createAction.mockReturnValue(
      new Promise((resolve) => {
        answerTarget.addEventListener('answer', () => {
          resolve({ status: 'error', code: 'UNKNOWN' });
        });
      }),
    );
    renderCopyForm();
    const submitButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Add transaction' });

    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(submitButton.disabled).toBe(true);
    });

    answerTarget.dispatchEvent(new Event('answer'));
    await waitFor(() => {
      expect(submitButton.disabled).toBe(false);
    });
  });

  it('pre-fills the form with the existing transaction in edit mode', () => {
    renderEditForm();

    expect(getInputValue('Amount')).toBe('1234.56');
    expect(getInputValue('Note')).toBe('Groceries');
    expect(screen.getByRole('button', { name: 'Category' }).textContent).toContain('Food');
    screen.getByRole('button', { name: 'Save changes' });
  });

  it('keeps the original transaction date in edit mode', () => {
    renderEditForm();

    expect(getInputValue('Date')).toBe('2025-02-03');
  });

  it('pre-fills a duplicate with the source fields but resets the date to today', () => {
    renderCopyForm();

    expect(getInputValue('Amount')).toBe('1234.56');
    expect(getInputValue('Note')).toBe('Groceries');
    expect(screen.getByRole('button', { name: 'Category' }).textContent).toContain('Food');
    expect(getInputValue('Date')).toBe(getTodayDate());
    expect(getInputValue('Date')).not.toBe('2025-02-03');
    screen.getByRole('button', { name: 'Add transaction' });
  });

  it('creates a new transaction when submitting a duplicate', async () => {
    createAction.mockResolvedValue({ status: 'success' });
    renderCopyForm();

    clickButton('Add transaction');

    await waitFor(() => {
      expect(createAction).toHaveBeenCalledExactlyOnceWith({
        values: {
          amount: '1234.56',
          currency: 'UAH',
          categoryId: 'food',
          type: 'expense',
          date: getTodayDate(),
          note: 'Groceries',
        },
        view: VIEW,
        locale: 'en',
      });
    });
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('routes a valid edit submission to updateAction with the transaction id', async () => {
    updateAction.mockResolvedValue({ status: 'success' });
    renderEditForm();

    clickButton('Save changes');

    await waitFor(() => {
      expect(updateAction).toHaveBeenCalledExactlyOnceWith({
        id: 'transaction-1',
        values: {
          amount: '1234.56',
          currency: 'UAH',
          categoryId: 'food',
          type: 'expense',
          date: '2025-02-03',
          note: 'Groceries',
        },
        view: VIEW,
        locale: 'en',
      });
    });
    expect(createAction).not.toHaveBeenCalled();
  });
});

describe('a new transaction', () => {
  it('starts as an expense of today in the default currency', () => {
    renderCreateForm();

    expect(screen.getByRole('button', { name: 'Expense' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('combobox').textContent).toContain('USD');
    expect(getInputValue('Date')).toBe(getTodayDate());
    expect(getInputValue('Amount')).toBe('');
    expect(screen.getByRole('button', { name: 'Category' }).textContent).toContain(
      'Select a category',
    );
  });

  it('opens the currencies with ArrowDown and highlights the chosen one', () => {
    renderCreateForm();
    const field = screen.getByRole('combobox', { name: 'USD' });
    expect(field.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(field, { key: 'ArrowDown' });

    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen
        .getByRole('searchbox', { name: 'Search currencies' })
        .getAttribute('aria-activedescendant'),
    ).toBe(screen.getByRole('option', { name: 'USD' }).id);
  });
});

describe('the decimal mark of the amount', () => {
  describe.each(LOCALE_CODE_LIST)('in the locale "%s"', (locale) => {
    it.each(ACCEPTED_AMOUNT_LIST)('saves "%s" as 12.50 in a new transaction', async (amount) => {
      createAction.mockResolvedValue({ status: 'success' });
      renderCreateForm(locale);
      openCategoryPicker();
      fireEvent.click(screen.getByRole('option', { name: 'Food' }));
      typeAmount(amount);

      clickButton('Add transaction');

      await waitFor(() => {
        expect(createAction).toHaveBeenCalledOnce();
      });
      expect(createAction.mock.calls).toMatchObject([[{ values: { amount: '12.50' }, locale }]]);
    });

    it.each(ACCEPTED_AMOUNT_LIST)(
      'saves "%s" as 12.50 in an edited transaction',
      async (amount) => {
        updateAction.mockResolvedValue({ status: 'success' });
        renderEditForm(locale);
        typeAmount(amount);

        clickButton('Save changes');

        await waitFor(() => {
          expect(updateAction).toHaveBeenCalledOnce();
        });
        expect(updateAction.mock.calls).toMatchObject([[{ values: { amount: '12.50' }, locale }]]);
      },
    );

    it.each(REFUSED_AMOUNT_LIST)('refuses "%s" in a new transaction', async (amount) => {
      renderCreateForm(locale);
      openCategoryPicker();
      fireEvent.click(screen.getByRole('option', { name: 'Food' }));
      typeAmount(amount);

      clickButton('Add transaction');

      await screen.findByText('Enter a positive amount.');
      expect(createAction).not.toHaveBeenCalled();
    });

    it.each(REFUSED_AMOUNT_LIST)('refuses "%s" in an edited transaction', async (amount) => {
      renderEditForm(locale);
      typeAmount(amount);

      clickButton('Save changes');

      await screen.findByText('Enter a positive amount.');
      expect(updateAction).not.toHaveBeenCalled();
    });
  });
});

describe('the way back without a save', () => {
  it.each([
    ['a new transaction', renderCreateForm],
    ['an edited transaction', renderEditForm],
  ])('leads from %s to the same place in the list', (_name, renderTarget) => {
    renderTarget();

    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/transactions?period=2025-02&page=3&type=expense&categoryId=food&search=coffee&sortBy=amount&sortOrder=asc',
    );
  });
});

describe('a save that fails', () => {
  it.each([
    ['the message of the code', 'NOT_FOUND', 'It could not be found.'],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('shows %s and keeps the values', async (_name, code, text) => {
    updateAction.mockResolvedValue({ status: 'error', code });
    renderEditForm();
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Changed note' } });

    clickButton('Save changes');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(getInputValue('Note')).toBe('Changed note');
  });
});

describe('a new save after a failed one', () => {
  it('removes the message of a failed request while the next request runs', async () => {
    updateAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Changed note' } });
    await submitAndWaitForMessage('It could not be found.');

    await submitAndHoldRequest();

    expect(getAlertTextList()).toEqual([]);
  });

  it('replaces the message of a failed request with the error of a field', async () => {
    updateAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Changed note' } });
    await submitAndWaitForMessage('It could not be found.');
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '' } });
    await screen.findByText('Enter a positive amount.');
    screen.getByText('It could not be found.');

    clickButton('Save changes');

    await waitFor(() => {
      expect(getAlertTextList()).toEqual(['Enter a positive amount.']);
    });
    expect(updateAction).toHaveBeenCalledOnce();
  });

  it.each([
    ['another', 'INTERNAL_ERROR', 'Something went wrong.'],
    ['the same', 'NOT_FOUND', 'It could not be found.'],
  ] as const)(
    'shows only %s message when the next request fails, and keeps the values',
    async (_name, code, text) => {
      updateAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
      renderEditForm();
      fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Changed note' } });
      await submitAndWaitForMessage('It could not be found.');

      const answerRequest = await submitAndHoldRequest();
      await answerRequest({ status: 'error', code });
      await waitForSubmitButton({ isDisabled: false });

      expect(getAlertTextList()).toEqual([text]);
      expect(getInputValue('Note')).toBe('Changed note');
      expect(updateAction.mock.calls.map(([{ values }]) => values.note)).toEqual([
        'Changed note',
        'Changed note',
      ]);
    },
  );
});

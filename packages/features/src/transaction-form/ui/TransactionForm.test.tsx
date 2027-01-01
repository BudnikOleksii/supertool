import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { ErrorCatcher } from '@supertool/port-fakes/src/ErrorCatcher';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { CreateTransactionAction } from '../api/create-create-transaction-action';
import type { OpenSavedTransactionAction } from '../api/create-open-saved-transaction-action';
import type { UpdateTransactionAction } from '../api/create-update-transaction-action';
import type { SavedTransaction, TransactionFormState } from '../model/transaction-form-state';

import { TransactionForm } from './TransactionForm';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ push }),
  Link: ({
    href,
    children,
    onMouseDown,
  }: Pick<ComponentProps<'a'>, 'children' | 'onMouseDown'> & {
    href: string | { pathname: string; query: Record<string, string> };
  }) => (
    <a
      onMouseDown={onMouseDown}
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
    done: 'Done',
    submitAndAddAnother: 'Save and add another',
    submit: 'Add transaction',
    save: 'Save changes',
    saved: 'Saved: {amount}, {category}, {date}',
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
const UKRAINIAN_MESSAGES = {
  ...MESSAGES,
  transactionForm: {
    ...MESSAGES.transactionForm,
    done: 'Готово',
    submitAndAddAnother: 'Зберегти й додати ще',
    saved: 'Збережено: {amount}, {category}, {date}',
  },
};
const VIEW = {
  type: 'expense',
  categoryId: 'food',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;

const LIST_QUERY = { period: '2025-02', page: '3', ...VIEW };
const ALL_MONTHS_QUERY = { period: '2025-02', allMonths: 'true', page: '3', ...VIEW };
const LIST_PERIOD = { isAllMonths: false, period: '2025-02' };

const ACCEPTED_AMOUNT_LIST = ['12,5', '12,50', '12.5'];
const REFUSED_AMOUNT_LIST = ['1,234.50', '1.234,50', '1,2,3', '1,234'];

const createAction = vi.fn<CreateTransactionAction>();
const updateAction = vi.fn<UpdateTransactionAction>();
const openSavedAction = vi.fn<OpenSavedTransactionAction>();

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const buildCategory = (
  override: Partial<CategoryResponseDto> & Pick<CategoryResponseDto, 'id' | 'name' | 'type'>,
): CategoryResponseDto => ({
  parentId: null,
  monthlyLimit: null,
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
    <NextIntlClientProvider
      locale={locale}
      messages={locale === 'uk' ? UKRAINIAN_MESSAGES : MESSAGES}
    >
      {form}
    </NextIntlClientProvider>,
  );
};

const renderCreateForm = (locale?: string, defaultCurrency: string | null = 'USD'): void => {
  renderForm(
    <TransactionForm
      createAction={createAction}
      openSavedAction={openSavedAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={defaultCurrency}
      view={VIEW}
      listQuery={LIST_QUERY}
    />,
    locale,
  );
};

const renderCopyForm = (locale?: string): void => {
  renderForm(
    <TransactionForm
      createAction={createAction}
      openSavedAction={openSavedAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={null}
      view={VIEW}
      listQuery={LIST_QUERY}
      copyFrom={EXISTING_TRANSACTION}
    />,
    locale,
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

const getCategoryField = (): HTMLElement => screen.getByRole('combobox', { name: /^Category, / });

const getCurrencyField = (): HTMLElement => screen.getByRole('combobox', { name: /^Currency, / });

const openCategoryPicker = (): void => {
  fireEvent.click(getCategoryField());
};

const expectCategoryOptions = (presentName: string, absentName: string): void => {
  screen.getByRole('option', { name: presentName });
  expect(screen.queryByRole('option', { name: absentName })).toBeNull();
};

const typeAmount = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value } });
};

const chooseOption = (field: HTMLElement, name: string): void => {
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('option', { name }));
};

const typeDate = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value } });
};

const FIELD_NAME_LIST = ['amount', 'currency', 'category', 'date'] as const;

type FieldName = (typeof FIELD_NAME_LIST)[number];

const FIELD_BY_NAME: Record<
  FieldName,
  { get: () => HTMLElement; makeWrong: () => void; correct: () => void; message: string }
> = {
  amount: {
    get: () => screen.getByRole('textbox', { name: 'Amount' }),
    makeWrong: () => {
      typeAmount('');
    },
    correct: () => {
      typeAmount('10');
    },
    message: 'Enter a positive amount.',
  },
  currency: {
    get: getCurrencyField,
    makeWrong: () => {
      chooseOption(getCurrencyField(), 'UAH');
    },
    correct: () => {
      chooseOption(getCurrencyField(), 'EUR');
    },
    message: 'Choose a valid currency.',
  },
  category: {
    get: getCategoryField,
    makeWrong: () => {
      clickButton('Income');
    },
    correct: () => {
      chooseOption(getCategoryField(), 'Salary');
    },
    message: 'Choose a category.',
  },
  date: {
    get: () => screen.getByLabelText('Date'),
    makeWrong: () => {
      typeDate('2205-03-25');
    },
    correct: () => {
      typeDate('2025-02-03');
    },
    message: 'Enter a date from January 2000.',
  },
};

const renderFilledCreateForm = (): void => {
  renderCreateForm('en', 'UAH');
  typeAmount('10');
  chooseOption(getCategoryField(), 'Food');
};

const FORM_LIST = [
  { form: 'a new', renderTarget: renderFilledCreateForm, submitName: 'Add transaction' },
  { form: 'a copied', renderTarget: renderCopyForm, submitName: 'Add transaction' },
  { form: 'an edited', renderTarget: renderEditForm, submitName: 'Save changes' },
];

const runTimers = async (): Promise<void> => {
  await act(async () => {
    await vi.runAllTimersAsync();
  });
};

const saveAndRunTimers = async (submitName: string): Promise<void> => {
  await runTimers();
  clickButton(submitName);
  await runTimers();
};

const saveWrongForm = async (wrongFieldList: readonly FieldName[]): Promise<void> => {
  renderEditForm();
  for (const name of wrongFieldList) {
    FIELD_BY_NAME[name].makeWrong();
  }
  await saveAndRunTimers('Save changes');
};

const getDescription = (field: HTMLElement): string | null => {
  const idList = field.getAttribute('aria-describedby');

  if (idList === null) {
    return null;
  }

  return idList
    .split(' ')
    .map((id) => {
      const element = document.querySelector(`[id="${id}"]`);

      if (element === null) {
        throw new Error(`No element with the id ${id}`);
      }

      return element.textContent;
    })
    .join(' ');
};

const focusNote = (): HTMLElement => {
  const note = screen.getByLabelText('Note');
  act(() => {
    note.focus();
  });

  return note;
};

const checkIsInvalid = (field: HTMLElement): boolean =>
  field.getAttribute('aria-invalid') === 'true';

const expectClosedAndFocused = (field: HTMLElement): void => {
  expect(document.activeElement).toBe(field);
  expect(field.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('listbox')).toBeNull();
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

afterEach(() => {
  vi.useRealTimers();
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
    expect(getCategoryField().textContent).toContain('Food');

    clickButton('Income');
    await waitFor(() => {
      expect(getCategoryField().textContent).toContain('Select a category');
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
    expect(getCategoryField().textContent).toContain('Food');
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
    expect(getCategoryField().textContent).toContain('Food');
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
        listPeriod: LIST_PERIOD,
        locale: 'en',
        afterSave: 'openList',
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
        listPeriod: LIST_PERIOD,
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
    expect(screen.getByRole('combobox', { name: 'Currency, USD' }).textContent).toContain('USD');
    expect(getInputValue('Date')).toBe(getTodayDate());
    expect(getInputValue('Amount')).toBe('');
    expect(getCategoryField().textContent).toContain('Select a category');
  });

  it('opens the currencies with ArrowDown and highlights the chosen one', () => {
    renderCreateForm();
    const field = screen.getByRole('combobox', { name: 'Currency, USD' });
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

const PLACE_LIST = [
  { place: 'one month', listQuery: LIST_QUERY, listPeriod: LIST_PERIOD },
  {
    place: 'all months',
    listQuery: ALL_MONTHS_QUERY,
    listPeriod: { isAllMonths: true, period: '2025-02' },
  },
];

describe.each(PLACE_LIST)('a form opened from $place', ({ listQuery, listPeriod }) => {
  const formProps = {
    categoryList: CATEGORY_LIST,
    defaultCurrency: 'UAH',
    view: VIEW,
    listQuery,
  };

  it('sends its place with a new transaction', async () => {
    createAction.mockResolvedValue({ status: 'success' });
    renderForm(
      <TransactionForm
        {...formProps}
        createAction={createAction}
        openSavedAction={openSavedAction}
      />,
    );
    typeAmount('10');
    chooseOption(getCategoryField(), 'Food');

    clickButton('Add transaction');

    await waitFor(() => {
      expect(createAction.mock.calls).toMatchObject([[{ view: VIEW, listPeriod }]]);
    });
  });

  it('sends its place with a copied transaction', async () => {
    createAction.mockResolvedValue({ status: 'success' });
    renderForm(
      <TransactionForm
        {...formProps}
        createAction={createAction}
        openSavedAction={openSavedAction}
        copyFrom={EXISTING_TRANSACTION}
      />,
    );

    clickButton('Add transaction');

    await waitFor(() => {
      expect(createAction.mock.calls).toMatchObject([[{ view: VIEW, listPeriod }]]);
    });
  });

  it('sends its place with an edited transaction', async () => {
    updateAction.mockResolvedValue({ status: 'success' });
    renderForm(
      <TransactionForm
        {...formProps}
        updateAction={updateAction}
        transaction={EXISTING_TRANSACTION}
      />,
    );

    clickButton('Save changes');

    await waitFor(() => {
      expect(updateAction.mock.calls).toMatchObject([[{ view: VIEW, listPeriod }]]);
    });
  });

  it('leads back to its place with "Cancel"', () => {
    renderForm(
      <TransactionForm
        {...formProps}
        createAction={createAction}
        openSavedAction={openSavedAction}
      />,
    );

    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      `/transactions?${new URLSearchParams(listQuery).toString()}`,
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

describe('the focus after a save that the server refuses', () => {
  it('stays on the note, and no field is invalid', async () => {
    vi.useFakeTimers();
    updateAction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    const note = focusNote();

    await saveAndRunTimers('Save changes');

    expect(getAlertTextList()).toEqual(['It could not be found.']);
    for (const field of [...FIELD_NAME_LIST.map((name) => FIELD_BY_NAME[name].get()), note]) {
      expect(checkIsInvalid(field)).toBe(false);
      expect(getDescription(field)).toBeNull();
    }
    expect(document.activeElement).toBe(note);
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

describe('the names of the currency and the category', () => {
  it('hold the name of the field and the chosen value', () => {
    renderCreateForm();
    chooseOption(getCategoryField(), 'Food');

    screen.getByRole('combobox', { name: 'Currency, USD' });
    screen.getByRole('combobox', { name: 'Category, Food' });
  });

  it('hold the name of the field and the placeholder without a choice', () => {
    renderCreateForm('en', null);

    screen.getByRole('combobox', { name: 'Currency, Select a currency' });
    screen.getByRole('combobox', { name: 'Category, Select a category' });
  });
});

describe('a save with wrong values', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  describe.each(FORM_LIST)('in the form of $form transaction', ({ renderTarget, submitName }) => {
    it.each<{ wrongFieldList: FieldName[]; focused: FieldName }>([
      { wrongFieldList: ['amount', 'currency', 'category', 'date'], focused: 'amount' },
      { wrongFieldList: ['currency', 'category', 'date'], focused: 'currency' },
      { wrongFieldList: ['category', 'date'], focused: 'category' },
      { wrongFieldList: ['date'], focused: 'date' },
    ])(
      'focuses the $focused when these are wrong: $wrongFieldList',
      async ({ wrongFieldList, focused }) => {
        renderTarget();
        for (const name of wrongFieldList) {
          FIELD_BY_NAME[name].makeWrong();
        }

        await saveAndRunTimers(submitName);

        expect(getAlertTextList()).toEqual(
          wrongFieldList.map((name) => FIELD_BY_NAME[name].message),
        );
        expect(document.activeElement).toBe(FIELD_BY_NAME[focused].get());
        expect(createAction).not.toHaveBeenCalled();
        expect(updateAction).not.toHaveBeenCalled();
      },
    );
  });

  it('focuses the closed category when only the category is missing', async () => {
    renderCreateForm();
    typeAmount('10');

    await saveAndRunTimers('Add transaction');

    expect(getAlertTextList()).toEqual(['Choose a category.']);
    expectClosedAndFocused(getCategoryField());
  });

  it('focuses the closed currency when only the currency is missing', async () => {
    renderCreateForm('en', null);
    typeAmount('10');
    chooseOption(getCategoryField(), 'Food');

    await saveAndRunTimers('Add transaction');

    expect(getAlertTextList()).toEqual(['Choose a valid currency.']);
    expectClosedAndFocused(getCurrencyField());
  });
});

describe('a wrong field after a failed save', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each(FIELD_NAME_LIST)('reports the %s as invalid, described by its message', async (name) => {
    await saveWrongForm(FIELD_NAME_LIST);

    const field = FIELD_BY_NAME[name].get();
    expect(checkIsInvalid(field)).toBe(true);
    expect(getDescription(field)).toBe(FIELD_BY_NAME[name].message);
  });

  it.each(FIELD_NAME_LIST)('stops reporting the %s when it is corrected', async (name) => {
    await saveWrongForm(FIELD_NAME_LIST);

    FIELD_BY_NAME[name].correct();
    await runTimers();

    expect(screen.queryByText(FIELD_BY_NAME[name].message)).toBeNull();
    for (const fieldName of FIELD_NAME_LIST) {
      const field = FIELD_BY_NAME[fieldName].get();
      const isWrong = fieldName !== name;
      expect(checkIsInvalid(field)).toBe(isWrong);
      expect(getDescription(field)).toBe(isWrong ? FIELD_BY_NAME[fieldName].message : null);
    }
  });
});

describe('a field that the user leaves before the first save', () => {
  it('shows a message for the empty amount, and none for the currency and the category', async () => {
    vi.useFakeTimers();
    renderCreateForm('en', null);
    const fieldList = [getCurrencyField(), getCategoryField(), FIELD_BY_NAME.amount.get()];

    act(() => {
      for (const field of fieldList) {
        field.focus();
        field.blur();
      }
    });
    await runTimers();

    expect(getAlertTextList()).toEqual(['Enter a positive amount.']);
  });

  it('shows a message for a wrong date', async () => {
    vi.useFakeTimers();
    renderFilledCreateForm();
    const { get, makeWrong, message } = FIELD_BY_NAME.date;
    act(() => {
      get().focus();
    });
    makeWrong();
    await runTimers();
    expect(getAlertTextList()).toEqual([]);

    focusNote();
    await runTimers();

    expect(getAlertTextList()).toEqual([message]);
  });
});

const LOST_CONNECTION = new TypeError('Failed to fetch');

const expectLostSave = (submitName: string, amount: string): void => {
  expect(getAlertTextList()).toEqual(['Something went wrong.']);
  expect(getInputValue('Amount')).toBe(amount);
  expect(getInputValue('Note')).toBe('typed note');
  screen.getByRole('combobox', { name: 'Currency, UAH' });
  screen.getByRole('combobox', { name: 'Category, Food' });
  expect(screen.getByRole('button', { name: submitName })).toHaveProperty('disabled', false);
};

const saveAndLoseHeldRequest = async (
  action: typeof createAction | typeof updateAction,
  submitName: string,
): Promise<void> => {
  const request = prepareDeferred<void>();
  action.mockImplementationOnce(async () => {
    await request.promise;
    throw LOST_CONNECTION;
  });

  await saveAndRunTimers(submitName);
  expect(getAlertTextList()).toEqual([]);
  expect(screen.getByRole('button', { name: submitName })).toHaveProperty('disabled', true);

  request.resolve();
  await runTimers();
};

describe('a save without an answer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    {
      form: 'a new',
      action: createAction,
      renderTarget: renderFilledCreateForm,
      submitName: 'Add transaction',
      amount: '10',
    },
    {
      form: 'an edited',
      action: updateAction,
      renderTarget: renderEditForm,
      submitName: 'Save changes',
      amount: '1234.56',
    },
  ])(
    'keeps the values of $form transaction, and can be tried again',
    async ({ action, renderTarget, submitName, amount }) => {
      action.mockRejectedValueOnce(LOST_CONNECTION);
      renderTarget();
      fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'typed note' } });

      await saveAndRunTimers(submitName);
      expectLostSave(submitName, amount);

      await saveAndLoseHeldRequest(action, submitName);
      expectLostSave(submitName, amount);
      const [firstCall, ...laterCallList] = action.mock.calls;
      expect(laterCallList).toEqual([firstCall]);
    },
  );
});

const ADD_ANOTHER_NAME = 'Save and add another';
const ADD_ANOTHER_NAME_BY_LOCALE = { en: ADD_ANOTHER_NAME, uk: 'Зберегти й додати ще' };
const ADD_NAME = 'Add transaction';
const DONE_NAME = 'Done';
const TWICE = 2;

const SAVED_TRANSACTION: SavedTransaction = {
  id: 'saved-1',
  type: 'expense',
  amountText: 'UAH 250.00',
  categoryLabel: 'Food / Groceries',
  date: '2026-12-30',
};
const SAVED_TEXT = 'Saved: UAH 250.00, Food / Groceries, Dec 30, 2026';

const answerSaved = (override: Partial<SavedTransaction> = {}): TransactionFormState => ({
  status: 'saved',
  transaction: { ...SAVED_TRANSACTION, ...override },
});

const getStatusText = (): string | null => screen.getByRole('status').textContent;

const typeNote = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Note'), { target: { value } });
};

const fillNextTransaction = (): void => {
  typeAmount('20');
  chooseOption(getCategoryField(), 'Food');
  typeNote('typed note');
};

const saveFirstTransaction = async (): Promise<void> => {
  createAction.mockResolvedValueOnce(answerSaved());
  renderFilledCreateForm();
  await saveAndRunTimers(ADD_ANOTHER_NAME);
  expect(getStatusText()).toBe(SAVED_TEXT);
};

const holdNextRequest = (): ((answer: TransactionFormState) => Promise<void>) => {
  const request = prepareDeferred<TransactionFormState>();
  createAction.mockReturnValueOnce(request.promise);

  return async (answer) => {
    request.resolve(answer);
    await runTimers();
  };
};

const pressEnterInAmount = (): void => {
  const submitButton = screen
    .getByLabelText('Amount')
    .closest('form')
    ?.querySelector('button[type="submit"]');

  if (!submitButton) {
    throw new Error('The form has no submit button');
  }

  fireEvent.click(submitButton);
};

const SAVE_WAY_LIST = [
  {
    way: '"Save and add another"',
    afterSave: 'stayInForm',
    press: () => {
      clickButton(ADD_ANOTHER_NAME);
    },
  },
  {
    way: '"Add transaction"',
    afterSave: 'openList',
    press: () => {
      clickButton(ADD_NAME);
    },
  },
  {
    way: 'the first submit button, as Enter does',
    afterSave: 'openList',
    press: pressEnterInAmount,
  },
];

const expectSaveButtons = ({ isDisabled }: { isDisabled: boolean }): void => {
  for (const name of [ADD_ANOTHER_NAME, ADD_NAME]) {
    expect(screen.getByRole('button', { name })).toHaveProperty('disabled', isDisabled);
  }
};

describe('the button "Save and add another"', () => {
  it.each([
    { form: 'a new', locale: 'en', renderTarget: renderCreateForm },
    { form: 'a new', locale: 'uk', renderTarget: renderCreateForm },
    { form: 'a copied', locale: 'en', renderTarget: renderCopyForm },
    { form: 'a copied', locale: 'uk', renderTarget: renderCopyForm },
  ] as const)(
    'stands between "Cancel" and "Add transaction" in $form transaction ($locale)',
    ({ locale, renderTarget }) => {
      renderTarget(locale);

      const cancel = screen.getByRole('link', { name: 'Cancel' });
      expect(
        [...(cancel.parentElement?.children ?? [])].map(({ textContent }) => textContent),
      ).toEqual(['Cancel', ADD_ANOTHER_NAME_BY_LOCALE[locale], 'Add transaction']);
      expect(getStatusText()).toBe('');
    },
  );

  it('is not in the form of an edited transaction, and neither is the message', () => {
    renderEditForm();

    expect(screen.queryByRole('button', { name: ADD_ANOTHER_NAME })).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

const INCOME_VALUES = {
  type: 'income',
  categoryId: 'salary',
  currency: 'EUR',
  date: '2025-02-03',
  note: 'typed note',
} as const;

const fillIncome = (): void => {
  clickButton('Income');
  chooseOption(getCategoryField(), 'Salary');
  chooseOption(getCurrencyField(), INCOME_VALUES.currency);
  typeDate(INCOME_VALUES.date);
  typeNote(INCOME_VALUES.note);
};

const expectEmptyIncome = (): void => {
  expect(screen.getByRole('button', { name: 'Income' }).getAttribute('aria-pressed')).toBe('true');
  screen.getByRole('combobox', { name: 'Currency, EUR' });
  expect(getInputValue('Date')).toBe(INCOME_VALUES.date);
  expect(getInputValue('Amount')).toBe('');
  screen.getByRole('combobox', { name: 'Category, Select a category' });
  expect(getInputValue('Note')).toBe('');
};

const expectNoFieldError = (): void => {
  expect(getAlertTextList()).toEqual([]);
  for (const name of FIELD_NAME_LIST) {
    expect(checkIsInvalid(FIELD_BY_NAME[name].get())).toBe(false);
  }
};

const recordScrolls = (): unknown[] => {
  const scrolledList: unknown[] = [];
  const scrollSpy = vi.spyOn(globalThis.HTMLElement.prototype, 'scrollIntoView');
  onTestFinished(() => {
    scrollSpy.mockRestore();
  });
  scrollSpy.mockImplementation(function scroll(this: HTMLElement, options) {
    scrolledList.push({ element: this, options, focused: document.activeElement });
  });

  return scrolledList;
};

describe('the form after "Save and add another"', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    { form: 'a new', renderTarget: renderFilledCreateForm },
    { form: 'a copied', renderTarget: renderCopyForm },
  ])(
    'keeps the type, the currency and the date of $form transaction and empties the rest',
    async ({ renderTarget }) => {
      createAction.mockResolvedValue(answerSaved());
      renderTarget();
      fillIncome();

      await saveAndRunTimers(ADD_ANOTHER_NAME);

      expect(createAction).toHaveBeenCalledOnce();
      expect(createAction.mock.calls).toMatchObject([
        [{ values: INCOME_VALUES, afterSave: 'stayInForm' }],
      ]);
      expectEmptyIncome();
      expectNoFieldError();
    },
  );

  it('focuses the amount first and then brings the message into view', async () => {
    createAction.mockResolvedValue(answerSaved());
    renderCopyForm();
    focusNote();
    const scrolledList = recordScrolls();

    await saveAndRunTimers(ADD_ANOTHER_NAME);

    const amount = screen.getByLabelText('Amount');
    expect(document.activeElement).toBe(amount);
    expect(scrolledList).toEqual([
      { element: screen.getByRole('status'), options: { block: 'nearest' }, focused: amount },
    ]);
  });

  it('keeps a type, a currency and a date that were changed while the save ran', async () => {
    const answerRequest = holdNextRequest();
    renderFilledCreateForm();
    await saveAndRunTimers(ADD_ANOTHER_NAME);
    fillIncome();
    typeAmount('99');

    await answerRequest(answerSaved());

    expectEmptyIncome();
  });

  it('sends the next transaction with "Add transaction" and the same place in the list', async () => {
    await saveFirstTransaction();
    createAction.mockResolvedValueOnce({ status: 'success' });
    fillNextTransaction();

    await saveAndRunTimers(ADD_NAME);

    expect(createAction).toHaveBeenCalledTimes(TWICE);
    expect(createAction).toHaveBeenLastCalledWith({
      values: {
        type: 'expense',
        amount: '20.00',
        currency: 'UAH',
        categoryId: 'food',
        date: getTodayDate(),
        note: 'typed note',
      },
      view: VIEW,
      listPeriod: LIST_PERIOD,
      locale: 'en',
      afterSave: 'openList',
    });
  });
});

describe('the message about the saved transaction', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    { locale: 'en', text: SAVED_TEXT },
    { locale: 'uk', text: 'Збережено: UAH 250.00, Food / Groceries, 30 груд. 2026 р.' },
  ] as const)('stands above the type and is no alert: "$text"', async ({ locale, text }) => {
    createAction.mockResolvedValue(answerSaved());
    renderCopyForm(locale);

    await saveAndRunTimers(ADD_ANOTHER_NAME_BY_LOCALE[locale]);

    const status = screen.getByRole('status');
    expect(status.textContent).toBe(text);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      status.compareDocumentPosition(screen.getByRole('group', { name: 'Type' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  describe.each(SAVE_WAY_LIST)('after a new save with $way', ({ afterSave, press }) => {
    it('is gone while the request runs and after its error', async () => {
      await saveFirstTransaction();
      const answerRequest = holdNextRequest();
      fillNextTransaction();

      press();
      await runTimers();

      expect(createAction.mock.calls).toMatchObject([
        [{ afterSave: 'stayInForm' }],
        [{ afterSave }],
      ]);
      expect(getStatusText()).toBe('');

      await answerRequest({ status: 'error', code: 'NOT_FOUND' });

      expect(getStatusText()).toBe('');
      expect(getAlertTextList()).toEqual(['It could not be found.']);
    });

    it('is gone when a value is wrong, and nothing is sent', async () => {
      await saveFirstTransaction();

      press();
      await runTimers();

      expect(getStatusText()).toBe('');
      expect(getAlertTextList()).toEqual(['Enter a positive amount.', 'Choose a category.']);
      expect(createAction).toHaveBeenCalledOnce();
    });
  });

  it.each([
    { next: 'an equal', answer: answerSaved(), text: SAVED_TEXT },
    {
      next: 'another',
      answer: answerSaved({ amountText: 'UAH 20.00', categoryLabel: 'Taxi' }),
      text: 'Saved: UAH 20.00, Taxi, Dec 30, 2026',
    },
  ])('goes away and comes back with $next transaction', async ({ answer, text }) => {
    await saveFirstTransaction();
    const status = screen.getByRole('status');
    const answerRequest = holdNextRequest();
    fillNextTransaction();
    await saveAndRunTimers(ADD_ANOTHER_NAME);
    expect(getStatusText()).toBe('');

    await answerRequest(answer);

    expect(getStatusText()).toBe(text);
    expect(screen.getByRole('status')).toBe(status);
  });
});

const pressWithoutWait = async (first: string, second: string): Promise<void> => {
  clickButton(first);
  clickButton(second);
  await runTimers();
};

describe('two presses without a wait between them', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    { first: ADD_ANOTHER_NAME, second: ADD_ANOTHER_NAME, afterSave: 'stayInForm' },
    { first: ADD_ANOTHER_NAME, second: ADD_NAME, afterSave: 'stayInForm' },
    { first: ADD_NAME, second: ADD_ANOTHER_NAME, afterSave: 'openList' },
    { first: ADD_NAME, second: ADD_NAME, afterSave: 'openList' },
  ])('create one transaction: "$first", then "$second"', async ({ first, second, afterSave }) => {
    const answerRequest = holdNextRequest();
    renderFilledCreateForm();

    await pressWithoutWait(first, second);
    expectSaveButtons({ isDisabled: true });
    await answerRequest({ status: 'error', code: 'UNKNOWN' });
    expect(createAction.mock.calls).toMatchObject([[{ afterSave }]]);
    expectSaveButtons({ isDisabled: false });

    await saveAndRunTimers(second);
    expect(createAction).toHaveBeenCalledTimes(TWICE);
  });

  it('change an edited transaction once', async () => {
    updateAction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();

    await pressWithoutWait('Save changes', 'Save changes');

    expect(updateAction).toHaveBeenCalledOnce();
  });
});

describe('"Save and add another" with wrong values', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  describe.each<{ wrongFieldList: FieldName[]; focused: FieldName }>([
    { wrongFieldList: ['amount', 'category', 'date'], focused: 'amount' },
    { wrongFieldList: ['category', 'date'], focused: 'category' },
    { wrongFieldList: ['date'], focused: 'date' },
  ])('when these are wrong: $wrongFieldList', ({ wrongFieldList, focused }) => {
    const expectRefused = async (): Promise<void> => {
      const callCount = createAction.mock.calls.length;
      for (const name of wrongFieldList) {
        FIELD_BY_NAME[name].makeWrong();
      }

      await saveAndRunTimers(ADD_ANOTHER_NAME);

      expect(getAlertTextList()).toEqual(wrongFieldList.map((name) => FIELD_BY_NAME[name].message));
      expect(document.activeElement).toBe(FIELD_BY_NAME[focused].get());
      expect(createAction).toHaveBeenCalledTimes(callCount);
    };

    it(`sends nothing and focuses the ${focused} in a fresh form`, async () => {
      renderFilledCreateForm();

      await expectRefused();
    });

    it(`sends nothing and focuses the ${focused} after an earlier save`, async () => {
      await saveFirstTransaction();
      fillNextTransaction();

      await expectRefused();
    });
  });
});

const expectNextTransaction = (date: string): void => {
  expect(getInputValue('Amount')).toBe('20');
  expect(getInputValue('Note')).toBe('typed note');
  expect(getInputValue('Date')).toBe(date);
  screen.getByRole('combobox', { name: 'Currency, UAH' });
  screen.getByRole('combobox', { name: 'Category, Food' });
};

describe('a failed "Save and add another" after a successful one', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    {
      failure: 'is refused',
      fail: () => createAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' }),
      text: 'It could not be found.',
    },
    {
      failure: 'gets no answer',
      fail: () => createAction.mockRejectedValueOnce(LOST_CONNECTION),
      text: 'Something went wrong.',
    },
    {
      failure: 'finds the session over',
      fail: () => createAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' }),
      text: 'The session is over. Sign in again.',
    },
  ])('keeps every value when it $failure', async ({ fail, text }) => {
    await saveFirstTransaction();
    fail();
    fillNextTransaction();
    typeDate('2025-02-03');

    await saveAndRunTimers(ADD_ANOTHER_NAME);

    expect(getAlertTextList()).toEqual([text]);
    expect(getStatusText()).toBe('');
    expectNextTransaction('2025-02-03');
  });
});

describe('a press of the mouse on an action of the form', () => {
  it.each([
    { action: '"Cancel"', role: 'link', name: 'Cancel' },
    { action: '"Save and add another"', role: 'button', name: ADD_ANOTHER_NAME },
    { action: '"Add transaction"', role: 'button', name: ADD_NAME },
    { action: '"Done"', role: 'button', name: DONE_NAME, renderTarget: saveFirstTransaction },
  ])('leaves the focus in the field: $action', async ({ role, name, renderTarget }) => {
    vi.useFakeTimers();
    await (renderTarget ?? renderCreateForm)();

    const isFocusMoved = fireEvent.mouseDown(screen.getByRole(role, { name }));

    expect(isFocusMoved).toBe(false);
  });
});

const UKRAINIAN_DONE_NAME = 'Готово';
const NEW_FORM_LIST = [
  { form: 'a new', renderTarget: renderFilledCreateForm },
  { form: 'a copied', renderTarget: renderCopyForm },
];
const MARCH_TRANSACTION = { id: 'march', date: '2024-03-08', type: 'expense' } as const;
const JANUARY_TRANSACTION = { id: 'january', date: '2024-01-05', type: 'income' } as const;
const FIRST_PAGE_QUERY = { period: '2024-03', ...VIEW };

const getActionTextList = (addAnotherName: string): (string | null)[] =>
  [...(screen.getByRole('button', { name: addAnotherName }).parentElement?.children ?? [])].map(
    ({ textContent }) => textContent,
  );

const saveNext = async (transaction: Partial<SavedTransaction>): Promise<void> => {
  createAction.mockResolvedValueOnce(answerSaved(transaction));
  fillNextTransaction();
  await saveAndRunTimers(ADD_ANOTHER_NAME);
};

const saveMarchTransaction = async (): Promise<void> => {
  renderFilledCreateForm();
  await saveNext(MARCH_TRANSACTION);
};

const holdDone = (): (() => Promise<void>) => {
  const request = prepareDeferred<void>();
  openSavedAction.mockImplementationOnce(async () => {
    await request.promise;
    throw LOST_CONNECTION;
  });
  const loseRequest = async (): Promise<void> => {
    request.resolve();
    await runTimers();
  };
  onTestFinished(async () => {
    await act(async () => {
      request.resolve();
      await request.promise;
    });
  });

  return loseRequest;
};

const getOpenedTransactionList = (): unknown[] =>
  openSavedAction.mock.calls.map(([{ transaction }]) => transaction);

describe('the way out of the form after "Save and add another"', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  describe.each(NEW_FORM_LIST)('in the form of $form transaction', ({ renderTarget }) => {
    it('is "Done" in place of "Cancel" after a successful save', async () => {
      createAction.mockResolvedValueOnce(answerSaved());
      renderTarget();

      await saveAndRunTimers(ADD_ANOTHER_NAME);

      expect(getActionTextList(ADD_ANOTHER_NAME)).toEqual([DONE_NAME, ADD_ANOTHER_NAME, ADD_NAME]);
      screen.getByRole('button', { name: DONE_NAME });
      expect(screen.queryByText('Cancel')).toBeNull();
    });

    it('stays "Cancel" after a first save that fails', async () => {
      createAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
      renderTarget();

      await saveAndRunTimers(ADD_ANOTHER_NAME);

      expect(getAlertTextList()).toEqual(['It could not be found.']);
      screen.getByRole('link', { name: 'Cancel' });
      expect(screen.queryByText(DONE_NAME)).toBeNull();
    });

    it('stays "Cancel" after a first save with a wrong value', async () => {
      renderTarget();
      typeAmount('');

      await saveAndRunTimers(ADD_ANOTHER_NAME);

      expect(getAlertTextList()).toEqual(['Enter a positive amount.']);
      screen.getByRole('link', { name: 'Cancel' });
      expect(screen.queryByText(DONE_NAME)).toBeNull();
    });
  });

  it('is called "Готово" in Ukrainian', async () => {
    createAction.mockResolvedValueOnce(answerSaved());
    renderCopyForm('uk');

    await saveAndRunTimers(ADD_ANOTHER_NAME_BY_LOCALE.uk);

    screen.getByRole('button', { name: UKRAINIAN_DONE_NAME });
    expect(screen.queryByText('Cancel')).toBeNull();
  });

  it('is always "Cancel" in the form of an edited transaction', async () => {
    updateAction.mockResolvedValueOnce({ status: 'success' });
    renderEditForm();

    await saveAndRunTimers('Save changes');

    screen.getByRole('link', { name: 'Cancel' });
    expect(screen.queryByText(DONE_NAME)).toBeNull();
  });
});

describe('"Done"', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each([
    {
      failure: 'is refused',
      fail: () => createAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' }),
    },
    {
      failure: 'gets no answer',
      fail: () => createAction.mockRejectedValueOnce(LOST_CONNECTION),
    },
    {
      failure: 'finds the session over',
      fail: () => createAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' }),
    },
  ])('leads to the earlier transaction when a later save $failure', async ({ fail }) => {
    openSavedAction.mockRejectedValueOnce(LOST_CONNECTION);
    await saveMarchTransaction();
    fail();
    fillNextTransaction();
    await saveAndRunTimers(ADD_ANOTHER_NAME);

    await saveAndRunTimers(DONE_NAME);

    expect(getOpenedTransactionList()).toEqual([MARCH_TRANSACTION]);
  });

  it('opens the one saved last, not the latest date, and saves nothing', async () => {
    openSavedAction.mockRejectedValueOnce(LOST_CONNECTION);
    await saveMarchTransaction();
    await saveNext(JANUARY_TRANSACTION);
    fillNextTransaction();
    typeDate('2024-02-02');

    await saveAndRunTimers(DONE_NAME);

    expect(openSavedAction).toHaveBeenCalledExactlyOnceWith({
      transaction: JANUARY_TRANSACTION,
      view: VIEW,
      listPeriod: LIST_PERIOD,
      locale: 'en',
    });
    expect(createAction).toHaveBeenCalledTimes(TWICE);
  });

  it.each([
    { place: 'the month', listQuery: LIST_QUERY, query: FIRST_PAGE_QUERY },
    {
      place: 'all months',
      listQuery: ALL_MONTHS_QUERY,
      query: { period: '2025-02', allMonths: 'true', ...VIEW },
    },
  ])('opens the first page of $place when it gets no answer', async ({ listQuery, query }) => {
    createAction.mockResolvedValueOnce(answerSaved(MARCH_TRANSACTION));
    openSavedAction.mockRejectedValueOnce(LOST_CONNECTION);
    renderForm(
      <TransactionForm
        createAction={createAction}
        openSavedAction={openSavedAction}
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        view={VIEW}
        listQuery={listQuery}
        copyFrom={EXISTING_TRANSACTION}
      />,
    );
    await saveAndRunTimers(ADD_ANOTHER_NAME);

    await saveAndRunTimers(DONE_NAME);

    expect(push).toHaveBeenCalledExactlyOnceWith({ pathname: '/transactions', query });
    expect(getAlertTextList()).toEqual([]);
  });

  it('follows the redirect of its action, and opens no other page', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => {
      consoleSpy.mockRestore();
    });
    const digest = 'NEXT_REDIRECT;push;/transactions?page=2;307;';
    createAction.mockResolvedValueOnce(answerSaved());
    openSavedAction.mockRejectedValueOnce(Object.assign(new Error('NEXT_REDIRECT'), { digest }));
    renderForm(
      <ErrorCatcher>
        <TransactionForm
          createAction={createAction}
          openSavedAction={openSavedAction}
          categoryList={CATEGORY_LIST}
          defaultCurrency={null}
          view={VIEW}
          listQuery={LIST_QUERY}
          copyFrom={EXISTING_TRANSACTION}
        />
      </ErrorCatcher>,
    );
    await saveAndRunTimers(ADD_ANOTHER_NAME);

    await saveAndRunTimers(DONE_NAME);

    screen.getByText(digest);
    expect(push).not.toHaveBeenCalled();
  });
});

const pressDoneAndThen = async (press: () => void): Promise<void> => {
  act(() => {
    screen.getByRole('button', { name: DONE_NAME }).click();
    press();
  });
  await runTimers();
};

describe('"Done" and a save at the same time', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each<{ end: string; answer: TransactionFormState; opened: unknown }>([
    { end: 'is saved', answer: answerSaved(JANUARY_TRANSACTION), opened: JANUARY_TRANSACTION },
    { end: 'fails', answer: { status: 'error', code: 'NOT_FOUND' }, opened: MARCH_TRANSACTION },
  ])('waits for the save that runs, which $end', async ({ answer, opened }) => {
    openSavedAction.mockRejectedValueOnce(LOST_CONNECTION);
    await saveMarchTransaction();
    const answerRequest = holdNextRequest();
    fillNextTransaction();
    await saveAndRunTimers(ADD_ANOTHER_NAME);

    await saveAndRunTimers(DONE_NAME);
    expect(openSavedAction).not.toHaveBeenCalled();
    await answerRequest(answer);

    expect(getOpenedTransactionList()).toEqual([opened]);
  });

  it('asks once with two presses, and can be pressed again after the end', async () => {
    const loseRequest = holdDone();
    await saveMarchTransaction();

    await pressWithoutWait(DONE_NAME, DONE_NAME);
    await loseRequest();
    expect(openSavedAction).toHaveBeenCalledOnce();

    openSavedAction.mockRejectedValueOnce(LOST_CONNECTION);
    await saveAndRunTimers(DONE_NAME);
    expect(openSavedAction).toHaveBeenCalledTimes(TWICE);
  });

  it.each([ADD_ANOTHER_NAME, ADD_NAME])(
    'sends nothing with "%s" after the press, and keeps the values and the message',
    async (name) => {
      const loseRequest = holdDone();
      await saveMarchTransaction();
      fillNextTransaction();

      await pressDoneAndThen(() => {
        screen.getByRole('button', { name }).click();
      });
      expectSaveButtons({ isDisabled: true });
      expect(screen.getByRole('button', { name: DONE_NAME })).toHaveProperty('disabled', false);
      await loseRequest();

      expect(createAction).toHaveBeenCalledOnce();
      expect(getStatusText()).not.toBe('');
      expectNextTransaction(getTodayDate());
    },
  );

  it('does not let the browser submit the form while it runs', async () => {
    holdDone();
    await saveMarchTransaction();
    await saveAndRunTimers(DONE_NAME);
    const form = screen.getByLabelText('Amount').closest('form');

    expect(form !== null && fireEvent.submit(form)).toBe(false);
    expect(getAlertTextList()).toEqual([]);
  });
});

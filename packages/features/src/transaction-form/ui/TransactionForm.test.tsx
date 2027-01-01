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
const ALL_MONTHS_QUERY = { period: '2025-02', allMonths: 'true', page: '3', ...VIEW };
const LIST_PERIOD = { isAllMonths: false, period: '2025-02' };

const ACCEPTED_AMOUNT_LIST = ['12,5', '12,50', '12.5'];
const REFUSED_AMOUNT_LIST = ['1,234.50', '1.234,50', '1,2,3', '1,234'];

const createAction = vi.fn<CreateTransactionAction>();
const updateAction = vi.fn<UpdateTransactionAction>();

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
    <NextIntlClientProvider locale={locale} messages={MESSAGES}>
      {form}
    </NextIntlClientProvider>,
  );
};

const renderCreateForm = (locale?: string, defaultCurrency: string | null = 'USD'): void => {
  renderForm(
    <TransactionForm
      createAction={createAction}
      categoryList={CATEGORY_LIST}
      defaultCurrency={defaultCurrency}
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
    renderForm(<TransactionForm {...formProps} createAction={createAction} />);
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
    renderForm(<TransactionForm {...formProps} createAction={createAction} />);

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

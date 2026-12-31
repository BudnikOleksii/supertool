import type { ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { CreateRecurringTransactionAction } from '../api/create-create-recurring-transaction-action';
import type { UpdateRecurringTransactionAction } from '../api/create-update-recurring-transaction-action';
import type { RecurringTransactionFormState } from '../model/recurring-transaction-form-state';

import { RecurringTransactionForm } from './RecurringTransactionForm';
import { CATEGORY_LIST, RULE, RULE_VALUES } from './test-support/form-fixtures';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink };
});

const LIST_QUERY = { status: 'paused', page: '2' };
const PAST_DATE_NOTE = 'Nothing is created for past dates.';
const EDIT_NOTE = 'Created transactions stay.';

const ACCEPTED_AMOUNT_LIST = ['12,5', '12,50', '12.5'];
const REFUSED_AMOUNT_LIST = ['1,234.50', '1.234,50', '1,2,3', '1,234'];

const createAction = vi.fn<CreateRecurringTransactionAction>();
const updateAction = vi.fn<UpdateRecurringTransactionAction>();

const renderForm = (form: ReactElement, locale = 'en'): void => {
  render(<TestMessages locale={locale}>{form}</TestMessages>);
};

const renderNewForm = (defaultCurrency: string | null = 'USD', locale?: string): void => {
  renderForm(
    <RecurringTransactionForm
      createAction={createAction}
      defaultCurrency={defaultCurrency}
      categoryList={CATEGORY_LIST}
      listQuery={LIST_QUERY}
    />,
    locale,
  );
};

const renderEditForm = (
  override: Partial<RecurringTransactionResponseDto> = {},
  locale?: string,
): void => {
  renderForm(
    <RecurringTransactionForm
      updateAction={updateAction}
      recurringTransaction={{ ...RULE, ...override }}
      status="paused"
      categoryList={CATEGORY_LIST}
      listQuery={LIST_QUERY}
    />,
    locale,
  );
};

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const getInputValue = (label: string): string =>
  screen.getByLabelText<HTMLInputElement>(label).value;

const getInputValueList = (): string[] =>
  ['Amount', 'Note', 'Start date', 'Repeat every', 'End date'].map(getInputValue);

const changeInput = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const getCurrencyField = (): HTMLElement => screen.getByRole('combobox', { name: /^Currency, / });

const getCategoryField = (): HTMLElement => screen.getByRole('combobox', { name: /^Category, / });

const getCategoryText = (): string | null => getCategoryField().textContent;

const getIntervalText = (): string | null =>
  screen.getByRole('combobox', { name: 'Interval' }).textContent;

const chooseOption = (field: HTMLElement, name: string): void => {
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('option', { name }));
};

const chooseCategory = (name: string): void => {
  chooseOption(getCategoryField(), name);
};

const getFieldMessage = async (label: string, message: string): Promise<HTMLElement> => {
  const field = screen
    .getAllByRole('group')
    .find((group) => group.dataset.slot === 'field' && within(group).queryByText(label) !== null);

  if (field === undefined) {
    throw new Error(`No field ${label}`);
  }

  return within(field).findByText(message);
};

const setHalfTyped = (label: string): void => {
  Object.defineProperty(screen.getByLabelText(label), 'validity', {
    value: { badInput: true },
    configurable: true,
  });
};

const removeHalfTyped = (label: string): void => {
  Object.defineProperty(screen.getByLabelText(label), 'validity', {
    value: { badInput: false },
    configurable: true,
  });
};

const leaveField = async (label: string): Promise<void> => {
  await act(async () => {
    fireEvent.blur(screen.getByLabelText(label));
  });
};

const waitForSaveButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveProperty(
      'disabled',
      isDisabled,
    );
  });
};

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map(({ textContent }) => textContent);

const failSave = async (text: string): Promise<void> => {
  clickButton('Save changes');
  await screen.findByText(text);
  await waitForSaveButton({ isDisabled: false });
};

const holdNextRequest = (): (() => Promise<void>) => {
  const request = prepareDeferred<RecurringTransactionFormState>();
  const refuseRequest = async (): Promise<void> => {
    await act(async () => {
      request.resolve({ status: 'error', code: 'NO_DATE_LEFT' });
      await request.promise;
    });
  };
  onTestFinished(refuseRequest);
  updateAction.mockReturnValueOnce(request.promise);

  return refuseRequest;
};

const FIELD_NAME_LIST = [
  'amount',
  'currency',
  'category',
  'start date',
  'step',
  'end date',
] as const;

type FieldName = (typeof FIELD_NAME_LIST)[number];

const FIELD_BY_NAME: Record<
  FieldName,
  { get: () => HTMLElement; makeWrong: () => void; correct: () => void; message: string }
> = {
  amount: {
    get: () => screen.getByRole('textbox', { name: 'Amount' }),
    makeWrong: () => {
      changeInput('Amount', '');
    },
    correct: () => {
      changeInput('Amount', '10');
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
      chooseCategory('Salary');
    },
    message: 'Choose a category.',
  },
  'start date': {
    get: () => screen.getByLabelText('Start date'),
    makeWrong: () => {
      changeInput('Start date', '2205-03-25');
    },
    correct: () => {
      changeInput('Start date', '2025-02-03');
    },
    message: 'Enter a date from January 2000.',
  },
  step: {
    get: () => screen.getByRole('textbox', { name: 'Repeat every' }),
    makeWrong: () => {
      changeInput('Repeat every', '0');
    },
    correct: () => {
      changeInput('Repeat every', '3');
    },
    message: 'Enter a whole number.',
  },
  'end date': {
    get: () => screen.getByLabelText('End date'),
    makeWrong: () => {
      setHalfTyped('End date');
    },
    correct: () => {
      removeHalfTyped('End date');
      fireEvent.keyUp(screen.getByLabelText('End date'), { key: 'Backspace' });
    },
    message: 'Enter a valid date.',
  },
};

const ALL_MESSAGE_LIST = FIELD_NAME_LIST.map((name) => FIELD_BY_NAME[name].message);

const renderFilledNewForm = (): void => {
  renderNewForm('UAH');
  changeInput('Amount', '10');
  chooseCategory('Rent');
};

const FORM_LIST = [
  { form: 'a new', renderTarget: renderFilledNewForm, submitName: 'Add rule' },
  { form: 'an edited', renderTarget: renderEditForm, submitName: 'Save changes' },
];

const makeWrong = (nameList: readonly FieldName[]): void => {
  for (const name of nameList) {
    FIELD_BY_NAME[name].makeWrong();
  }
};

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

const saveWrongForm = async (): Promise<void> => {
  renderEditForm();
  makeWrong(FIELD_NAME_LIST);
  await saveAndRunTimers('Save changes');
};

const leaveEachField = async (): Promise<void> => {
  act(() => {
    for (const name of FIELD_NAME_LIST) {
      const field = FIELD_BY_NAME[name].get();
      field.focus();
      field.blur();
    }
  });
  await runTimers();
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

const checkIsInvalid = (field: HTMLElement): boolean =>
  field.getAttribute('aria-invalid') === 'true';

const expectWrongField = (name: FieldName): void => {
  const { get, message } = FIELD_BY_NAME[name];
  expect(checkIsInvalid(get())).toBe(true);
  expect(getDescription(get())).toBe(
    name === 'start date' ? `${PAST_DATE_NOTE} ${message}` : message,
  );
};

const expectValidField = (name: FieldName): void => {
  const field = FIELD_BY_NAME[name].get();
  expect(checkIsInvalid(field)).toBe(false);
  expect(getDescription(field)).toBe(name === 'start date' ? PAST_DATE_NOTE : null);
};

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
  vi.resetAllMocks();
});

describe('a new recurring transaction', () => {
  it('starts as a monthly expense from today in the default currency, without an end', () => {
    renderNewForm();

    screen.getByRole('button', { name: 'Expense', pressed: true });
    screen.getByRole('combobox', { name: 'Currency, USD' });
    expect(getCategoryText()).toContain('Select a category');
    expect(getIntervalText()).toContain('Month');
    expect(getInputValueList()).toEqual(['', '', getTodayDate(), '1', '']);
  });

  it('has no currency when the user has no default one', () => {
    renderNewForm(null);

    screen.getByRole('combobox', { name: 'Currency, Select a currency' });
  });

  it('describes the start date with the note about past dates only', () => {
    renderNewForm();

    const noteId = screen.getByLabelText('Start date').getAttribute('aria-describedby');
    expect(screen.getByText(PAST_DATE_NOTE).id).toBe(noteId);
    expect(screen.queryByText(EDIT_NOTE)).toBeNull();
  });

  it('sends the typed values, the amount as a string', async () => {
    createAction.mockResolvedValue({ status: 'success' });
    renderNewForm();
    changeInput('Amount', '1234.5');
    chooseCategory('Rent');
    changeInput('Repeat every', '99');
    changeInput('Start date', '2025-02-03');
    changeInput('End date', '2025-02-03');

    clickButton('Add rule');

    await waitFor(() => {
      expect(createAction).toHaveBeenCalledExactlyOnceWith({
        values: {
          type: 'expense',
          amount: '1234.50',
          currency: 'USD',
          categoryId: 'rent',
          note: '',
          startDate: '2025-02-03',
          interval: 'month',
          step: '99',
          endDate: '2025-02-03',
        },
        locale: 'en',
      });
    });
  });
});

describe('an edited recurring transaction', () => {
  it('starts with the values of the rule and both notes', () => {
    renderEditForm();

    screen.getByRole('button', { name: 'Expense', pressed: true });
    screen.getByRole('combobox', { name: 'Currency, UAH' });
    expect(getCategoryText()).toContain('Rent');
    expect(getIntervalText()).toContain('Week');
    expect(getInputValueList()).toEqual(['1234.56', 'Flat', '2025-02-03', '2', '2099-12-31']);
    screen.getByText(PAST_DATE_NOTE);
    screen.getByText(EDIT_NOTE);
  });

  it('has an empty end date for a rule without an end', () => {
    renderEditForm({ endDate: null });

    expect(getInputValue('End date')).toBe('');
  });

  it('sends the values with the id and the status of the list', async () => {
    updateAction.mockResolvedValue({ status: 'success' });
    renderEditForm();
    fireEvent.click(screen.getByRole('combobox', { name: 'Interval' }));
    const option = await screen.findByRole('option', { name: 'Year' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    clickButton('Save changes');

    await waitFor(() => {
      expect(updateAction).toHaveBeenCalledExactlyOnceWith({
        id: 'rule-1',
        values: { ...RULE_VALUES, interval: 'year' },
        status: 'paused',
        locale: 'en',
      });
    });
    expect(createAction).not.toHaveBeenCalled();
  });
});

describe('the decimal mark of the amount', () => {
  describe.each(LOCALE_CODE_LIST)('in the locale "%s"', (locale) => {
    it.each(ACCEPTED_AMOUNT_LIST)('saves "%s" as 12.50 in a new rule', async (amount) => {
      createAction.mockResolvedValue({ status: 'success' });
      renderNewForm('USD', locale);
      chooseCategory('Rent');
      changeInput('Amount', amount);

      clickButton('Add rule');

      await waitFor(() => {
        expect(createAction).toHaveBeenCalledOnce();
      });
      expect(createAction.mock.calls).toMatchObject([[{ values: { amount: '12.50' }, locale }]]);
    });

    it.each(ACCEPTED_AMOUNT_LIST)('saves "%s" as 12.50 in an edited rule', async (amount) => {
      updateAction.mockResolvedValue({ status: 'success' });
      renderEditForm({}, locale);
      changeInput('Amount', amount);

      clickButton('Save changes');

      await waitFor(() => {
        expect(updateAction).toHaveBeenCalledOnce();
      });
      expect(updateAction.mock.calls).toMatchObject([[{ values: { amount: '12.50' }, locale }]]);
    });

    it.each(REFUSED_AMOUNT_LIST)('refuses "%s" in a new rule', async (amount) => {
      renderNewForm('USD', locale);
      chooseCategory('Rent');
      changeInput('Amount', amount);

      clickButton('Add rule');

      await getFieldMessage('Amount', 'Enter a positive amount.');
      expect(createAction).not.toHaveBeenCalled();
    });

    it.each(REFUSED_AMOUNT_LIST)('refuses "%s" in an edited rule', async (amount) => {
      renderEditForm({}, locale);
      changeInput('Amount', amount);

      clickButton('Save changes');

      await getFieldMessage('Amount', 'Enter a positive amount.');
      expect(updateAction).not.toHaveBeenCalled();
    });
  });
});

describe('the type and the way back', () => {
  it('clears a category of the other type and offers the ones of the new type', async () => {
    renderEditForm();

    clickButton('Income');

    await waitFor(() => {
      expect(getCategoryText()).toContain('Select a category');
    });
    expect(getAlertTextList()).toEqual([]);
    fireEvent.click(getCategoryField());
    screen.getByRole('option', { name: 'Salary' });
    expect(screen.queryByRole('option', { name: 'Rent' })).toBeNull();
  });

  it('does not bring the cleared category back with the old type, and sends nothing', async () => {
    renderEditForm();

    clickButton('Income');
    clickButton('Expense');
    clickButton('Save changes');

    await getFieldMessage('Category', 'Choose a category.');
    expect(getCategoryText()).toContain('Select a category');
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('keeps the category when the chosen type is chosen again', () => {
    renderEditForm();

    clickButton('Expense');

    expect(getCategoryText()).toContain('Rent');
  });

  it.each([
    ['a new', renderNewForm],
    ['an edited', renderEditForm],
  ])('leads from %s recurring transaction to the same place in the list', (_name, renderTarget) => {
    renderTarget();

    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/transactions/recurring?status=paused&page=2',
    );
  });
});

describe('a value that is not valid', () => {
  it.each([
    ['Amount', '0', 'Enter a positive amount.'],
    ['Amount', '1.234', 'Enter a positive amount.'],
    ['Repeat every', '0', 'Enter a whole number.'],
    ['Repeat every', '100', 'Enter a whole number.'],
    ['Repeat every', '1.5', 'Enter a whole number.'],
    ['Start date', '', 'Enter a valid date.'],
    ['Start date', '1999-12-31', 'Enter a date from January 2000.'],
    ['Start date', '2205-03-25', 'Enter a date from January 2000.'],
    ['End date', '2025-02-02', 'The end is before the start.'],
  ])('shows its message under "%s" for "%s" and sends nothing', async (label, value, message) => {
    renderEditForm();
    changeInput(label, value);

    clickButton('Save changes');

    await getFieldMessage(label, message);
    expect(getAlertTextList()).toEqual([message]);
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('shows the messages of a missing currency, a missing category and the end date together', async () => {
    renderNewForm(null);
    changeInput('Amount', '10');
    changeInput('Start date', '2025-02-03');
    changeInput('End date', '2025-02-02');

    clickButton('Add rule');

    await getFieldMessage('Currency', 'Choose a valid currency.');
    await getFieldMessage('Category', 'Choose a category.');
    await getFieldMessage('End date', 'The end is before the start.');
    expect(createAction).not.toHaveBeenCalled();
  });

  it('checks the end date again when the start date changes after a save', async () => {
    renderEditForm({ endDate: '2025-03-01' });
    changeInput('Start date', '2025-04-01');
    clickButton('Save changes');
    await getFieldMessage('End date', 'The end is before the start.');

    changeInput('Start date', '2025-02-01');
    await waitFor(() => {
      expect(getAlertTextList()).toEqual([]);
    });

    changeInput('Start date', '2025-04-01');
    await getFieldMessage('End date', 'The end is before the start.');
  });

  it('shows the message of a category that a change of the type clears after a save', async () => {
    renderEditForm();
    changeInput('Amount', '');
    clickButton('Save changes');
    await getFieldMessage('Amount', 'Enter a positive amount.');

    clickButton('Income');

    await getFieldMessage('Category', 'Choose a category.');
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('gets no message when the user leaves the field, so the buttons stay in place', async () => {
    renderEditForm();
    changeInput('End date', '2025-02-02');

    await leaveField('End date');

    expect(getAlertTextList()).toEqual([]);
  });

  it('loses its message while the user corrects it, before the field is left', async () => {
    renderEditForm();
    changeInput('End date', '2025-02-02');
    clickButton('Save changes');
    await getFieldMessage('End date', 'The end is before the start.');

    changeInput('End date', '2099-01-01');

    await waitFor(() => {
      expect(getAlertTextList()).toEqual([]);
    });
  });

  it('loses its message when the end date is cleared at once', async () => {
    renderEditForm();
    changeInput('End date', '2025-02-02');
    clickButton('Save changes');
    await getFieldMessage('End date', 'The end is before the start.');

    changeInput('End date', '');

    await waitFor(() => {
      expect(getAlertTextList()).toEqual([]);
    });
  });
});

describe('an end date that is typed only in part', () => {
  it('is not sent as a rule without an end, and has its message only after the save', async () => {
    renderEditForm({ endDate: null });
    setHalfTyped('End date');
    await leaveField('End date');
    expect(getAlertTextList()).toEqual([]);

    clickButton('Save changes');

    await getFieldMessage('End date', 'Enter a valid date.');
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('loses its message when its last part is cleared, before the field is left', async () => {
    renderEditForm({ endDate: null });
    setHalfTyped('End date');
    clickButton('Save changes');
    await getFieldMessage('End date', 'Enter a valid date.');

    removeHalfTyped('End date');
    fireEvent.keyUp(screen.getByLabelText('End date'), { key: 'Backspace' });

    await waitFor(() => {
      expect(getAlertTextList()).toEqual([]);
    });
    expect(updateAction).not.toHaveBeenCalled();
  });

  it('gets no message from a key before the save', async () => {
    renderEditForm({ endDate: null });
    setHalfTyped('End date');

    await act(async () => {
      fireEvent.keyUp(screen.getByLabelText('End date'), { key: '1' });
    });

    expect(getAlertTextList()).toEqual([]);
  });
});

describe('a save that fails', () => {
  it.each([
    ['the message of the code', 'NOT_FOUND', 'It could not be found.'],
    ['that no date is left', 'NO_DATE_LEFT', 'No date is left.'],
    [
      'that the category does not match',
      'CATEGORY_TYPE_MISMATCH',
      'The category has another type.',
    ],
    ['a general message', 'UNPROCESSABLE_ENTITY', 'Something went wrong.'],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('shows %s and keeps the values', async (_name, code, text) => {
    updateAction.mockResolvedValue({ status: 'error', code });
    renderEditForm();
    changeInput('Note', 'Changed note');
    changeInput('Repeat every', '3');

    clickButton('Save changes');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(getInputValue('Note')).toBe('Changed note');
    expect(getInputValue('Repeat every')).toBe('3');
  });

  it('offers the sign-in as a link', async () => {
    updateAction.mockResolvedValue({ status: 'error', code: 'UNAUTHORIZED' });
    renderEditForm();

    clickButton('Save changes');

    const link = await screen.findByRole('link', { name: 'Sign in' });
    expect(link.getAttribute('href')).toBe('/sign-in');
  });
});

describe('a new submit', () => {
  it('disables the button and hides the old message until the answer comes', async () => {
    updateAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    await failSave('It could not be found.');
    const refuseRequest = holdNextRequest();

    clickButton('Save changes');

    await waitForSaveButton({ isDisabled: true });
    expect(getAlertTextList()).toEqual([]);

    await refuseRequest();
    await waitForSaveButton({ isDisabled: false });
    expect(getAlertTextList()).toEqual(['No date is left.']);
  });

  it('hides the old message also when it stops at a field', async () => {
    updateAction.mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    await failSave('It could not be found.');
    changeInput('Amount', '');

    clickButton('Save changes');

    await waitFor(() => {
      expect(getAlertTextList()).toEqual(['Enter a positive amount.']);
    });
    expect(updateAction).toHaveBeenCalledOnce();
  });
});

describe('the names of the currency and the category', () => {
  it('hold the name of the field and the chosen value', () => {
    renderNewForm();
    chooseCategory('Rent');

    screen.getByRole('combobox', { name: 'Currency, USD' });
    screen.getByRole('combobox', { name: 'Category, Rent' });
  });

  it('hold the name of the field and the placeholder without a choice', () => {
    renderNewForm(null);

    screen.getByRole('combobox', { name: 'Currency, Select a currency' });
    screen.getByRole('combobox', { name: 'Category, Select a category' });
  });
});

describe('the focus after a save', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  describe.each(FORM_LIST)(
    'in the form of $form recurring transaction',
    ({ renderTarget, submitName }) => {
      it.each<{ wrongFieldList: readonly FieldName[]; focused: FieldName }>([
        { wrongFieldList: FIELD_NAME_LIST, focused: 'amount' },
        {
          wrongFieldList: ['currency', 'category', 'start date', 'step', 'end date'],
          focused: 'currency',
        },
        { wrongFieldList: ['category', 'start date', 'step', 'end date'], focused: 'category' },
        { wrongFieldList: ['start date', 'step', 'end date'], focused: 'start date' },
        { wrongFieldList: ['step', 'end date'], focused: 'step' },
        { wrongFieldList: ['end date'], focused: 'end date' },
      ])(
        'is on the $focused when these are wrong: $wrongFieldList',
        async ({ wrongFieldList, focused }) => {
          renderTarget();
          makeWrong(wrongFieldList);

          await saveAndRunTimers(submitName);

          expect(getAlertTextList()).toEqual(
            wrongFieldList.map((name) => FIELD_BY_NAME[name].message),
          );
          expect(document.activeElement).toBe(FIELD_BY_NAME[focused].get());
          expect(createAction).not.toHaveBeenCalled();
          expect(updateAction).not.toHaveBeenCalled();
        },
      );

      it('is on the category when it is missing and the end date is before the start date', async () => {
        renderTarget();
        makeWrong(['category']);
        changeInput('End date', '2025-02-02');

        await saveAndRunTimers(submitName);

        expect(getAlertTextList()).toEqual(['Choose a category.', 'The end is before the start.']);
        expect(document.activeElement).toBe(getCategoryField());
        expect(createAction).not.toHaveBeenCalled();
        expect(updateAction).not.toHaveBeenCalled();
      });
    },
  );

  it('is on the closed category when only the category is missing', async () => {
    renderNewForm();
    changeInput('Amount', '10');

    await saveAndRunTimers('Add rule');

    expect(getAlertTextList()).toEqual(['Choose a category.']);
    expectClosedAndFocused(getCategoryField());
  });

  it('is on the closed currency when only the currency is missing', async () => {
    renderNewForm(null);
    changeInput('Amount', '10');
    chooseCategory('Rent');

    await saveAndRunTimers('Add rule');

    expect(getAlertTextList()).toEqual(['Choose a valid currency.']);
    expectClosedAndFocused(getCurrencyField());
  });

  it('stays on the note when the server refuses the save, and no field is invalid', async () => {
    updateAction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderEditForm();
    const note = screen.getByLabelText('Note');
    act(() => {
      note.focus();
    });

    await saveAndRunTimers('Save changes');

    expect(getAlertTextList()).toEqual(['It could not be found.']);
    for (const name of FIELD_NAME_LIST) {
      expectValidField(name);
    }
    expect(document.activeElement).toBe(note);
  });
});

describe('a wrong field after a failed save', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it.each(FIELD_NAME_LIST)('reports the %s as invalid, described by its message', async (name) => {
    await saveWrongForm();

    expectWrongField(name);
  });

  it.each(FIELD_NAME_LIST)('stops reporting the %s when it is corrected', async (name) => {
    await saveWrongForm();

    FIELD_BY_NAME[name].correct();
    await runTimers();

    expect(screen.queryByText(FIELD_BY_NAME[name].message)).toBeNull();
    expectValidField(name);
    for (const otherName of FIELD_NAME_LIST.filter((fieldName) => fieldName !== name)) {
      expectWrongField(otherName);
    }
  });
});

describe('a field that the user leaves', () => {
  it('neither shows a message before the first save nor removes one after it', async () => {
    vi.useFakeTimers();
    renderNewForm(null);
    makeWrong(['start date', 'step', 'end date']);

    await leaveEachField();
    expect(getAlertTextList()).toEqual([]);

    await saveAndRunTimers('Add rule');
    expect(getAlertTextList()).toEqual(ALL_MESSAGE_LIST);

    await leaveEachField();
    expect(getAlertTextList()).toEqual(ALL_MESSAGE_LIST);
  });
});

const LOST_CONNECTION = new TypeError('Failed to fetch');

const expectLostSave = (submitName: string, amount: string): void => {
  expect(getAlertTextList()).toEqual(['Something went wrong.']);
  expect(getInputValue('Amount')).toBe(amount);
  expect(getInputValue('Note')).toBe('typed note');
  screen.getByRole('combobox', { name: 'Currency, UAH' });
  screen.getByRole('combobox', { name: 'Category, Rent' });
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
      renderTarget: renderFilledNewForm,
      submitName: 'Add rule',
      amount: '10',
    },
    {
      form: 'an edited',
      action: updateAction,
      renderTarget: () => {
        renderEditForm();
      },
      submitName: 'Save changes',
      amount: '1234.56',
    },
  ])(
    'keeps the values of $form rule, and can be tried again',
    async ({ action, renderTarget, submitName, amount }) => {
      action.mockRejectedValueOnce(LOST_CONNECTION);
      renderTarget();
      changeInput('Note', 'typed note');

      await saveAndRunTimers(submitName);
      expectLostSave(submitName, amount);

      await saveAndLoseHeldRequest(action, submitName);
      expectLostSave(submitName, amount);
      const [firstCall, ...laterCallList] = action.mock.calls;
      expect(laterCallList).toEqual([firstCall]);
    },
  );
});

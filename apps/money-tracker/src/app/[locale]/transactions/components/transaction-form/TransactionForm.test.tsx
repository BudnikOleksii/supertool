import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';

import { TransactionForm } from './TransactionForm';

const { createTransaction, updateTransaction } = vi.hoisted(() => ({
  createTransaction: vi.fn(),
  updateTransaction: vi.fn(),
}));

vi.mock('../../../../../actions/create-transaction', () => ({ createTransaction }));

vi.mock('../../../../../actions/update-transaction', () => ({ updateTransaction }));

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign((key: string) => key, { has: () => true }),
  useLocale: () => 'en',
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#test">{children}</a>,
  redirect: vi.fn(),
}));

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

const openCategoryPicker = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'categoryLabel' }));
};

const expectCategoryOptions = (presentName: string, absentName: string): void => {
  screen.getByRole('option', { name: presentName });
  expect(screen.queryByRole('option', { name: absentName })).toBeNull();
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
    render(<TransactionForm categoryList={CATEGORY_LIST} defaultCurrency={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await screen.findByText('amountInvalid');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('rejects a new transaction dated after December of next year', async () => {
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        copyFrom={EXISTING_TRANSACTION}
      />,
    );

    fireEvent.change(screen.getByLabelText('dateLabel'), { target: { value: '2205-03-25' } });
    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await screen.findByText('dateOutOfRange');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('rejects an edited transaction dated before January 2000 and keeps the values', async () => {
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        transaction={EXISTING_TRANSACTION}
      />,
    );

    fireEvent.change(screen.getByLabelText('dateLabel'), { target: { value: '1999-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await screen.findByText('dateOutOfRange');
    expect((screen.getByLabelText('dateLabel') as HTMLInputElement).value).toBe('1999-12-31');
    expect((screen.getByLabelText('amountLabel') as HTMLInputElement).value).toBe('1234.56');
    expect(updateTransaction).not.toHaveBeenCalled();
  });

  it('re-scopes the category options to the selected type and clears an invalid selection', async () => {
    render(<TransactionForm categoryList={CATEGORY_LIST} defaultCurrency={null} />);

    openCategoryPicker();
    expectCategoryOptions('Food', 'Salary');

    fireEvent.click(screen.getByRole('option', { name: 'Food' }));
    expect(screen.getByRole('button', { name: 'categoryLabel' }).textContent).toContain('Food');

    fireEvent.click(screen.getByRole('button', { name: 'typeIncome' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'categoryLabel' }).textContent).toContain(
        'placeholder',
      );
    });

    openCategoryPicker();
    expectCategoryOptions('Salary', 'Food');
  });

  it('disables the submit button while the create action is pending', async () => {
    createTransaction.mockReturnValue(new Promise(() => {}));
    render(<TransactionForm categoryList={CATEGORY_LIST} defaultCurrency="USD" />);

    fireEvent.change(screen.getByLabelText('amountLabel'), { target: { value: '12.50' } });
    openCategoryPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'submit' }).hasAttribute('disabled')).toBe(true);
    });
  });

  it('pre-fills the form with the existing transaction in edit mode', () => {
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        transaction={EXISTING_TRANSACTION}
      />,
    );

    expect((screen.getByLabelText('amountLabel') as HTMLInputElement).value).toBe('1234.56');
    expect((screen.getByLabelText('noteLabel') as HTMLInputElement).value).toBe('Groceries');
    expect(screen.getByRole('button', { name: 'categoryLabel' }).textContent).toContain('Food');
    screen.getByRole('button', { name: 'save' });
  });

  it('keeps the original transaction date in edit mode', () => {
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        transaction={EXISTING_TRANSACTION}
      />,
    );

    expect((screen.getByLabelText('dateLabel') as HTMLInputElement).value).toBe('2025-02-03');
  });

  it('pre-fills a duplicate with the source fields but resets the date to today', () => {
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        copyFrom={EXISTING_TRANSACTION}
      />,
    );

    expect((screen.getByLabelText('amountLabel') as HTMLInputElement).value).toBe('1234.56');
    expect((screen.getByLabelText('noteLabel') as HTMLInputElement).value).toBe('Groceries');
    expect(screen.getByRole('button', { name: 'categoryLabel' }).textContent).toContain('Food');
    expect((screen.getByLabelText('dateLabel') as HTMLInputElement).value).toBe(getTodayDate());
    expect((screen.getByLabelText('dateLabel') as HTMLInputElement).value).not.toBe('2025-02-03');
    screen.getByRole('button', { name: 'submit' });
  });

  it('creates a new transaction when submitting a duplicate', async () => {
    createTransaction.mockResolvedValue({ status: 'success' });
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        copyFrom={EXISTING_TRANSACTION}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => {
      expect(createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: '1234.56',
          categoryId: 'food',
          type: 'expense',
          date: getTodayDate(),
        }),
        'en',
      );
    });
    expect(updateTransaction).not.toHaveBeenCalled();
  });

  it('routes a valid edit submission to updateTransaction with the transaction id', async () => {
    updateTransaction.mockResolvedValue({ status: 'success' });
    render(
      <TransactionForm
        categoryList={CATEGORY_LIST}
        defaultCurrency={null}
        transaction={EXISTING_TRANSACTION}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => {
      expect(updateTransaction).toHaveBeenCalledWith(
        'transaction-1',
        expect.objectContaining({ amount: '1234.56', categoryId: 'food', type: 'expense' }),
        'en',
      );
    });
    expect(createTransaction).not.toHaveBeenCalled();
  });
});

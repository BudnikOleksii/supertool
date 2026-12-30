import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CreateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-create-recurring-transaction-action';

import { RecurringTransactionNewScreen } from './RecurringTransactionNewScreen';
import { RENT_CATEGORY } from './test-support/recurring-transaction-fixtures';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink };
});

const createRecurringTransaction = vi.fn<CreateRecurringTransactionAction>();

const renderScreen = (
  override: Partial<ComponentProps<typeof RecurringTransactionNewScreen>> = {},
): void => {
  render(
    <RecurringTransactionNewScreen
      categoryListResult={{ status: 'success', categoryList: [RENT_CATEGORY] }}
      defaultCurrency="USD"
      listQuery={{ status: 'paused', page: '2' }}
      createRecurringTransactionAction={createRecurringTransaction}
      {...override}
    />,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionNewScreen', () => {
  it('opens the form in the default currency with the way back to the list', () => {
    renderScreen();

    expect(screen.getAllByRole('heading', { level: 1 }).map((title) => title.textContent)).toEqual([
      'Add a rule',
    ]);
    screen.getByRole('combobox', { name: 'Currency, USD' });
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/transactions/recurring?status=paused&page=2',
    );
  });

  it('saves with the action of its host', async () => {
    createRecurringTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderScreen();
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('combobox', { name: /^Category, / }));
    fireEvent.click(screen.getByRole('option', { name: 'Rent' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save the new rule' }));

    await screen.findByText('It could not be found.');
    expect(createRecurringTransaction).toHaveBeenCalledExactlyOnceWith({
      values: expect.objectContaining({ amount: '10.00', currency: 'USD', categoryId: 'rent' }),
      locale: 'en',
    });
  });

  it('asks for a category first when there is none', () => {
    renderScreen({ categoryListResult: { status: 'success', categoryList: [] } });

    screen.getByText('A rule needs a category.');
    expect(screen.getByRole('link', { name: 'Create a category' }).getAttribute('href')).toBe(
      '/categories/new',
    );
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });

  it('shows an error instead of the form when the categories cannot be read', () => {
    renderScreen({ categoryListResult: { status: 'error' } });

    expect(screen.getByRole('alert').textContent).toBe('The data could not be read.');
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });
});

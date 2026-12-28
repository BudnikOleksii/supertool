import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { buildRecurringTransaction } from '../test-support/build-recurring-transaction';
import { TestMessages } from '../test-support/TestMessages';
import { RecurringTransactionCard } from './RecurringTransactionCard';

const NOTE = 'Flat in the centre';

const renderCard = (override: Partial<RecurringTransactionResponseDto> = {}): void => {
  render(
    <ul>
      <RecurringTransactionCard
        recurringTransaction={buildRecurringTransaction(override)}
        locale="en"
      />
    </ul>,
    { wrapper: TestMessages },
  );
};

describe('RecurringTransactionCard', () => {
  it('shows every value of a recurring transaction in one row', () => {
    renderCard();

    screen.getByRole('listitem');
    screen.getByText('$1,234.56');
    screen.getByText('Expense');
    screen.getByText('Housing / Rent');
    screen.getByText(NOTE);
    screen.getByText('every 2 weeks');
    screen.getByText('Active');
    screen.getByText('Next date: Jan 19, 2099');
    screen.getByText('Ends: Dec 31, 2099');
  });

  it('shows no label for a next date, an end date and a note that are not there', () => {
    renderCard({ nextDate: null, endDate: null, note: ' ', status: 'paused' });

    screen.getByText('Paused');
    expect(screen.queryByText(/Next date/u)).toBeNull();
    expect(screen.queryByText(/Ends/u)).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(screen.getByRole('listitem').textContent).toBe(
      '$1,234.56ExpensePausedHousing / Rentevery 2 weeks',
    );
  });

  it('shows an income with a top-level category', () => {
    renderCard({ type: 'income', categoryName: 'Salary', categoryParentName: null });

    screen.getByText('Income');
    screen.getByText('Salary');
  });

  it.each([
    ['active', 'Active'],
    ['paused', 'Paused'],
    ['finished', 'Finished'],
  ] as const)('names the status %s in text', (status, label) => {
    renderCard({ status });

    screen.getByText(label);
  });
});

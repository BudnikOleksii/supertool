import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { RenderRowActions, RenderSelect } from '../recurring-transaction-list-slots';

import { buildRecurringTransaction } from '../test-support/build-recurring-transaction';
import { TestMessages } from '../test-support/TestMessages';
import { RecurringTransactionCard } from './RecurringTransactionCard';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('../test-support/TestLink');

  return { Link: TestLink };
});

const renderRowActions = vi.fn<RenderRowActions>();
const renderSelect = vi.fn<RenderSelect>();

const NOTE = 'Flat in the centre';

const renderCard = (override: Partial<RecurringTransactionResponseDto> = {}): void => {
  render(
    <ul>
      <RecurringTransactionCard
        recurringTransaction={buildRecurringTransaction(override)}
        listQuery={{ status: 'paused', page: '2' }}
        locale="en"
        renderSelect={renderSelect}
        renderRowActions={renderRowActions}
      />
    </ul>,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  renderRowActions.mockReset();
  renderSelect.mockReset();
});

describe('RecurringTransactionCard', () => {
  it.each(['active', 'paused', 'finished'] as const)(
    'hands the actions of a rule with the status %s what the row shows',
    (status) => {
      renderRowActions.mockReturnValue('the actions');

      renderCard({ status });

      expect(screen.getByRole('listitem').textContent).toContain('the actions');
      expect(renderRowActions).toHaveBeenCalledExactlyOnceWith({
        id: 'rule-1',
        status,
        formattedAmount: '$1,234.56',
        formattedInterval: 'every 2 weeks',
      });
    },
  );

  it.each(['active', 'paused', 'finished'] as const)(
    'starts the row of a rule with the status %s with its checkbox',
    (status) => {
      renderSelect.mockImplementation(({ id }) => `select ${id}`);

      renderCard({ status });

      expect(screen.getByRole('listitem').textContent).toMatch(/^select rule-1/u);
      expect(renderSelect).toHaveBeenCalledExactlyOnceWith({ id: 'rule-1' });
    },
  );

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

  it.each(['active', 'paused', 'finished'] as const)(
    'leads from a rule with the status %s to its form, with the place in the list',
    (status) => {
      renderCard({ status });

      expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
        '/transactions/recurring/rule-1/edit?status=paused&page=2',
      );
    },
  );

  it.each([
    ['active', 'Active'],
    ['paused', 'Paused'],
    ['finished', 'Finished'],
  ] as const)('names the status %s in text', (status, label) => {
    renderCard({ status });

    screen.getByText(label);
  });
});

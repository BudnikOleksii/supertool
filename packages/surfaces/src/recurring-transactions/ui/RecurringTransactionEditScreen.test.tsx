import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UpdateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-update-recurring-transaction-action';

import { RecurringTransactionEditScreen } from './RecurringTransactionEditScreen';
import { RENT_CATEGORY, RULE } from './test-support/recurring-transaction-fixtures';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink };
});

const LIST_PATH = '/transactions/recurring?status=paused&page=2';

const updateRecurringTransaction = vi.fn<UpdateRecurringTransactionAction>();

const renderScreen = (
  override: Partial<ComponentProps<typeof RecurringTransactionEditScreen>> = {},
): void => {
  render(
    <RecurringTransactionEditScreen
      categoryListResult={{ status: 'success', categoryList: [RENT_CATEGORY] }}
      recurringTransactionResult={{ status: 'success', recurringTransaction: RULE }}
      status="paused"
      listQuery={{ status: 'paused', page: '2' }}
      updateRecurringTransactionAction={updateRecurringTransaction}
      {...override}
    />,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionEditScreen', () => {
  it('opens the rule with the way back to the list', () => {
    renderScreen();

    expect(screen.getAllByRole('heading', { level: 1 }).map((title) => title.textContent)).toEqual([
      'Edit the rule',
    ]);
    screen.getByDisplayValue('1234.56');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(LIST_PATH);
  });

  it('saves with the action of its host and the status of the list', async () => {
    updateRecurringTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('It could not be found.');
    expect(updateRecurringTransaction).toHaveBeenCalledExactlyOnceWith({
      id: 'rule-1',
      values: expect.objectContaining({ amount: '1234.56', categoryId: 'rent' }),
      status: 'paused',
      locale: 'en',
    });
  });

  it.each([
    ['', {}],
    [', also when the categories cannot be read', { categoryListResult: { status: 'error' } }],
  ] as const)('says that an unknown rule does not exist%s', (_name, override) => {
    renderScreen({ recurringTransactionResult: { status: 'notFound' }, ...override });

    screen.getByText('There is no such rule.');
    expect(screen.getByRole('link', { name: 'To the list' }).getAttribute('href')).toBe(LIST_PATH);
    expect(screen.queryByLabelText('Amount')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['the categories', { categoryListResult: { status: 'error' } }],
    ['the rule', { recurringTransactionResult: { status: 'error' } }],
  ] as const)('shows an error instead of the form when %s cannot be read', (_name, override) => {
    renderScreen(override);

    expect(screen.getByRole('alert').textContent).toBe('The data could not be read.');
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecurringStatusFilter } from './RecurringStatusFilter';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  usePathname: () => '/transactions/recurring',
  useRouter: () => ({ replace }),
}));

const openFilter = (): void => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Filter by status' }));
};

afterEach(() => {
  vi.clearAllMocks();
});

describe('RecurringStatusFilter', () => {
  it('offers all, active, paused and finished', async () => {
    render(<RecurringStatusFilter status={undefined} />, { wrapper: TestMessages });
    openFilter();

    const optionList = await screen.findAllByRole('option');

    expect(optionList.map((option) => option.textContent)).toEqual([
      'All statuses',
      'Active',
      'Paused',
      'Finished',
    ]);
  });

  it.each([
    [undefined, 'All statuses'],
    ['paused', 'Paused'],
  ] as const)('shows the status %s of the address', (status, label) => {
    render(<RecurringStatusFilter status={status} />, { wrapper: TestMessages });

    expect(screen.getByRole('combobox').textContent).toContain(label);
  });

  it.each([
    [undefined, 'Paused', { status: 'paused' }],
    ['paused', 'All statuses', {}],
  ] as const)(
    'replaces the address of the status %s after the choice "%s"',
    async (status, label, query) => {
      render(<RecurringStatusFilter status={status} />, { wrapper: TestMessages });
      openFilter();

      const option = await screen.findByRole('option', { name: label });
      fireEvent.pointerDown(option);
      fireEvent.click(option);

      expect(replace.mock.calls).toStrictEqual([
        [{ pathname: '/transactions/recurring', query }, { scroll: false }],
      ]);
    },
  );
});

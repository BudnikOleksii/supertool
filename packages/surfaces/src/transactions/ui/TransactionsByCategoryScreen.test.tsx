import type { ReactElement } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { startTransition } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { TestMessages } from './test-support/TestMessages';
import { TransactionsByCategoryScreen } from './TransactionsByCategoryScreen';

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', async () => {
  const { getTestTranslations } = await import('./test-support/get-test-translations');

  return { getTranslations: getTestTranslations };
});

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return {
    Link: TestLink,
    redirect: vi.fn(),
    usePathname: () => '/transactions/by-category',
    useRouter: () => ({ replace: vi.fn() }),
  };
});

const FOOD = {
  categoryId: 'food',
  categoryName: 'Food',
  parentId: null,
  type: 'expense',
  total: '420.00',
  transactionCount: 12,
  monthlyLimit: null,
} as const;
const CAFE = {
  ...FOOD,
  categoryId: 'cafe',
  categoryName: 'Cafe',
  parentId: 'food',
  total: '120.00',
};

const getByCategory = vi.fn<AnalyticsApi['getByCategory']>();
const ANALYTICS_API = createFakeBackendApi({ analytics: { getByCategory } }).analytics;

const prepareScreen = (period: string): ReactElement => (
  <TransactionsByCategoryScreen analyticsApi={ANALYTICS_API} period={period} locale="en" />
);

const renderScreen = async () =>
  act(async () => render(prepareScreen('2025-02'), { wrapper: TestMessages }));

beforeEach(() => {
  getByCategory.mockResolvedValue({ categories: [FOOD, CAFE], currency: 'USD' });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('TransactionsByCategoryScreen', () => {
  it('shows the totals of the month and opens a category of the same month', async () => {
    await renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Totals by category');
    screen.getByText('February 2025');
    screen.getByText('$420.00');
    fireEvent.click(screen.getByRole('button', { name: /^Food/u }));

    screen.getByText('$120.00');
    expect(screen.getByRole('link', { name: /^Cafe/u }).getAttribute('href')).toBe(
      '/transactions/by-category/cafe?period=2025-02',
    );
    expect(getByCategory).toHaveBeenLastCalledWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
  });

  it('replaces the totals with the placeholder while another month loads', async () => {
    const { rerender } = await renderScreen();
    getByCategory.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      startTransition(() => {
        rerender(prepareScreen('2025-01'));
      });
    });

    expect(screen.queryByText('Food')).toBeNull();
    screen.getByText('January 2025');
  });
});

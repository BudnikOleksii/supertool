import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TransactionsSearchParams } from '../../model/parse-transactions-search-params';

import { TransactionEmptyState } from './TransactionEmptyState';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({
    href,
    children,
  }: Pick<ComponentProps<'a'>, 'children'> & {
    href: { pathname: string; query: Record<string, string> };
  }) => <a href={`${href.pathname}?${new URLSearchParams(href.query).toString()}`}>{children}</a>,
}));

const PARAMS: TransactionsSearchParams = {
  period: '2025-03',
  page: 2,
  sortBy: 'amount',
  sortOrder: 'asc',
};

const renderEmptyState = async (filters: Partial<TransactionsSearchParams>): Promise<void> => {
  const renderServerComponent = TransactionEmptyState;
  render(await renderServerComponent({ params: { ...PARAMS, ...filters } }));
};

describe('TransactionEmptyState', () => {
  it('says that the month is empty and offers nothing to clear', async () => {
    await renderEmptyState({});

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
    screen.getByText('empty.description');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([{ type: 'expense' as const }, { categoryId: 'food' }])(
    'says that nothing matches %j and links to the whole month',
    async (filters) => {
      await renderEmptyState(filters);

      screen.getByRole('heading', { level: 2, name: 'noMatches.title' });
      screen.getByText('noMatches.description');
      expect(screen.getByRole('link', { name: 'noMatches.clear' }).getAttribute('href')).toBe(
        '/transactions?period=2025-03',
      );
    },
  );

  it('says that nothing matches the search and links to the same view without it', async () => {
    await renderEmptyState({ search: 'coffee', type: 'expense', categoryId: 'food' });

    screen.getByRole('heading', { level: 2, name: 'noSearchMatches.title' });
    screen.getByText('noSearchMatches.description');
    expect(screen.getByRole('link', { name: 'noSearchMatches.clear' }).getAttribute('href')).toBe(
      '/transactions?period=2025-03&sortBy=amount&sortOrder=asc&type=expense&categoryId=food',
    );
  });
});

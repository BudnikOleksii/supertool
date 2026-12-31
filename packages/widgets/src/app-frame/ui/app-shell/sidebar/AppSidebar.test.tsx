import type { AnchorHTMLAttributes } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { NavItem } from '../../nav-item';
import type { ToolLink } from '../../tool-link';

import { AppSidebar } from './AppSidebar';
import { SidebarProvider } from './SidebarProvider';

let mockPathname = '/';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
  usePathname: () => mockPathname,
}));

const TEST_MESSAGES = {
  appFrame: {
    label: 'Tools',
    primaryNav: 'Primary navigation',
    labels: {
      dashboard: 'Dashboard',
      transactions: 'Transactions',
      transactionsByDate: 'By date',
      transactionsByCategory: 'By category',
      categories: 'Categories',
    },
    actions: { expand: 'Expand sidebar', collapse: 'Collapse sidebar' },
    tools: { moneyTracker: 'Money Tracker', healthAndFood: 'Health and Food' },
  },
};

const TOOL_FIXTURE_LIST: ToolLink[] = [
  {
    id: 'money-tracker',
    nameKey: 'appFrame.tools.moneyTracker',
    url: 'http://money.test',
    isCurrent: true,
  },
  {
    id: 'health-and-food',
    nameKey: 'appFrame.tools.healthAndFood',
    url: 'http://food.test',
    isCurrent: false,
  },
];

const NAV_ITEM_FIXTURE_LIST: NavItem[] = [
  { href: '/dashboard', labelKey: 'dashboard', icon: 'list' },
  {
    href: '/transactions',
    labelKey: 'transactions',
    icon: 'list',
    children: [
      { href: '/transactions', labelKey: 'transactionsByDate', icon: 'list' },
      {
        href: '/transactions/by-category',
        labelKey: 'transactionsByCategory',
        icon: 'list',
        disabled: true,
      },
    ],
  },
  { href: '/categories', labelKey: 'categories', icon: 'list' },
];

const buildSidebarTree = () => (
  <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
    <SidebarProvider>
      <AppSidebar tools={TOOL_FIXTURE_LIST} navItemList={NAV_ITEM_FIXTURE_LIST} />
    </SidebarProvider>
  </NextIntlClientProvider>
);

const renderSidebar = () => render(buildSidebarTree());

afterEach(() => {
  mockPathname = '/';
});

describe('AppSidebar', () => {
  it('renders leaf destinations as links and parents as expandable toggles', () => {
    renderSidebar();

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Categories' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Transactions' })).toBeDefined();
  });

  it('keeps the submenu collapsed until the parent is toggled', () => {
    renderSidebar();

    expect(screen.queryByRole('link', { name: 'By date' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Transactions' }));

    expect(screen.getByRole('link', { name: 'By date' })).toBeDefined();
  });

  it('renders disabled children as non-interactive placeholders, not links', () => {
    renderSidebar();
    fireEvent.click(screen.getByRole('button', { name: 'Transactions' }));

    expect(screen.queryByRole('link', { name: 'By category' })).toBeNull();
    expect(screen.getByText('By category').closest('[aria-disabled="true"]')).not.toBeNull();
  });

  it('marks the active destination with aria-current', () => {
    mockPathname = '/dashboard';
    renderSidebar();

    expect(screen.getByRole('link', { name: 'Dashboard', current: 'page' })).toBeDefined();
  });

  it.each([
    { pathname: '/categories/new', name: 'Categories' },
    { pathname: '/transactions/42/edit', name: 'By date' },
  ])('marks $name on the page $pathname below it', ({ pathname, name }) => {
    mockPathname = pathname;
    renderSidebar();

    expect(screen.getAllByRole('link', { current: 'page' })).toEqual([
      screen.getByRole('link', { name }),
    ]);
  });

  it('marks the open tool, and no other, on every page of the tool', () => {
    mockPathname = '/dashboard';
    renderSidebar();

    expect(screen.getAllByRole('link', { current: true })).toEqual([
      screen.getByRole('link', { name: 'Money Tracker' }),
    ]);
  });

  it('opens the parent submenu by default when one of its children is active', () => {
    mockPathname = '/transactions';
    renderSidebar();

    expect(screen.getByRole('link', { name: 'By date', current: 'page' })).toBeDefined();
  });

  it('auto-opens the active parent submenu after client navigation while mounted', () => {
    mockPathname = '/dashboard';
    const { rerender } = renderSidebar();

    expect(screen.queryByRole('link', { name: 'By date' })).toBeNull();

    mockPathname = '/transactions';
    rerender(buildSidebarTree());

    expect(screen.getByRole('link', { name: 'By date', current: 'page' })).toBeDefined();
  });

  it('collapses to an icon rail, keeping accessible names via aria-label', () => {
    renderSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeDefined();
  });
});

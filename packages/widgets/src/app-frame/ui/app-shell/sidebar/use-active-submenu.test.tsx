import { act, renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { describe, expect, it } from 'vitest';

import type { NavItem } from '../../nav-item';

import { useActiveSubmenu } from './use-active-submenu';

const DASHBOARD_HREF = '/dashboard';
const TRANSACTIONS_HREF = '/transactions';
const BY_CATEGORY_HREF = '/transactions/by-category';
const REPORTS_HREF = '/reports';
const MONTHLY_REPORT_HREF = '/reports/monthly';

const buildNavItemList = (): NavItem[] => [
  { href: DASHBOARD_HREF, labelKey: 'dashboard' },
  {
    href: TRANSACTIONS_HREF,
    labelKey: 'transactions',
    children: [
      { href: TRANSACTIONS_HREF, labelKey: 'transactionsByDate' },
      { href: BY_CATEGORY_HREF, labelKey: 'transactionsByCategory' },
    ],
  },
  {
    href: REPORTS_HREF,
    labelKey: 'reports',
    children: [{ href: MONTHLY_REPORT_HREF, labelKey: 'monthlyReport' }],
  },
];

const NAV_ITEM_LIST = buildNavItemList();

interface HookProps {
  activeHref: string;
  navItemList?: NavItem[];
}

interface Commit {
  activeHref: string;
  openHrefList: string[];
}

const renderActiveSubmenu = (initialHref: string) => {
  const commitList: Commit[] = [];
  const initialProps: HookProps = { activeHref: initialHref };
  const { result, rerender } = renderHook(
    ({ activeHref, navItemList = NAV_ITEM_LIST }: HookProps) => {
      const submenu = useActiveSubmenu(navItemList, activeHref);

      useLayoutEffect(() => {
        commitList.push({ activeHref, openHrefList: submenu.openHrefList });
      });

      return submenu;
    },
    { initialProps },
  );

  const toggleSubmenu = (href: string) => {
    act(() => {
      result.current.onToggleSubmenu(href);
    });
  };

  return { commitList, result, rerender, toggleSubmenu };
};

describe('useActiveSubmenu', () => {
  it('opens the parent of a newly active child in the first commit with that route', () => {
    const { commitList, rerender } = renderActiveSubmenu(DASHBOARD_HREF);

    rerender({ activeHref: BY_CATEGORY_HREF });

    expect(commitList).toEqual([
      { activeHref: DASHBOARD_HREF, openHrefList: [] },
      { activeHref: BY_CATEGORY_HREF, openHrefList: [TRANSACTIONS_HREF] },
    ]);
  });

  it('keeps a closed active parent closed while the route stays the same', () => {
    const { result, rerender, toggleSubmenu } = renderActiveSubmenu(BY_CATEGORY_HREF);

    toggleSubmenu(TRANSACTIONS_HREF);
    rerender({ activeHref: BY_CATEGORY_HREF });

    expect(result.current.openHrefList).toEqual([]);
  });

  it('keeps a closed active parent closed when the nav items arrive as a new array', () => {
    const { result, rerender, toggleSubmenu } = renderActiveSubmenu(BY_CATEGORY_HREF);

    toggleSubmenu(TRANSACTIONS_HREF);
    rerender({ activeHref: BY_CATEGORY_HREF, navItemList: buildNavItemList() });

    expect(result.current.openHrefList).toEqual([]);
  });

  it('opens a closed parent again on a navigation to its other child', () => {
    const { result, rerender, toggleSubmenu } = renderActiveSubmenu(TRANSACTIONS_HREF);

    toggleSubmenu(TRANSACTIONS_HREF);
    rerender({ activeHref: BY_CATEGORY_HREF });

    expect(result.current.openHrefList).toEqual([TRANSACTIONS_HREF]);
  });

  it('opens a closed parent again only when the user comes back to its child', () => {
    const { result, rerender, toggleSubmenu } = renderActiveSubmenu(BY_CATEGORY_HREF);

    toggleSubmenu(TRANSACTIONS_HREF);
    rerender({ activeHref: DASHBOARD_HREF });

    expect(result.current.openHrefList).toEqual([]);

    rerender({ activeHref: BY_CATEGORY_HREF });

    expect(result.current.openHrefList).toEqual([TRANSACTIONS_HREF]);
  });

  it('keeps the submenus opened by the user and by an earlier route open', () => {
    const { result, rerender, toggleSubmenu } = renderActiveSubmenu(DASHBOARD_HREF);

    toggleSubmenu(REPORTS_HREF);
    rerender({ activeHref: BY_CATEGORY_HREF });
    rerender({ activeHref: DASHBOARD_HREF });

    expect(new Set(result.current.openHrefList)).toEqual(
      new Set([REPORTS_HREF, TRANSACTIONS_HREF]),
    );
  });
});

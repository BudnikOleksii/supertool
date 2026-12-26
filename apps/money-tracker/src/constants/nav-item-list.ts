'use client';

import {
  ArrowLeftRight,
  CalendarDays,
  Import,
  LayoutDashboard,
  LayoutList,
  Repeat,
  Settings,
  Tags,
} from 'lucide-react';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

export const NAV_ITEM_LIST: NavItem[] = [
  { href: ROUTES.dashboard, labelKey: 'dashboard', Icon: LayoutDashboard },
  {
    href: ROUTES.transactions,
    labelKey: 'transactions',
    Icon: ArrowLeftRight,
    children: [
      { href: ROUTES.transactions, labelKey: 'transactionsByDate', Icon: CalendarDays },
      {
        href: ROUTES.transactionsByCategory,
        labelKey: 'transactionsByCategory',
        Icon: LayoutList,
      },
      {
        href: ROUTES.transactionsRecurring,
        labelKey: 'recurringTransactions',
        Icon: Repeat,
        disabled: true,
      },
      {
        href: ROUTES.transactionsImport,
        labelKey: 'transactionsImport',
        Icon: Import,
      },
    ],
  },
  { href: ROUTES.categories, labelKey: 'categories', Icon: Tags },
  { href: ROUTES.settings, labelKey: 'settings', Icon: Settings },
];

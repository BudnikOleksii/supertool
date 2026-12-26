'use client';

import type { FC, PropsWithChildren, ReactNode } from 'react';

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

import { updateLocale } from '@supertool/app-shell/src/server-actions/profile';
import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { TOOL_LIST } from '@supertool/config/src/tools-registry/tools';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { usePorts } from '@supertool/lib/src/ports-context/ports-context';
import { AppShell } from '@supertool/widgets/src/app-frame/ui/AppShell';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

const NAV_ITEM_LIST: NavItem[] = [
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

interface Props extends PropsWithChildren {
  isSignedIn: boolean;
  userName?: string | undefined;
  landingFooter?: ReactNode;
}

export const AppShellSection: FC<Props> = ({ isSignedIn, userName, landingFooter, children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { auth } = usePorts();

  const handleSignOut = async () => {
    try {
      await auth.signOut();
    } finally {
      router.replace(ROUTES.signIn);
      router.refresh();
    }
  };

  const handleOpenSettings = () => {
    router.push(ROUTES.settings);
  };

  const handleLocaleChange = async (locale: LocaleCode) => {
    if (!isSignedIn) {
      return;
    }

    await updateLocale(locale);
  };

  return (
    <AppShell
      tools={TOOL_LIST}
      navItems={NAV_ITEM_LIST}
      userName={userName}
      footer={pathname === ROUTES.home ? landingFooter : undefined}
      onLocaleChange={handleLocaleChange}
      onOpenSettings={handleOpenSettings}
      onSignOut={handleSignOut}
    >
      {children}
    </AppShell>
  );
};

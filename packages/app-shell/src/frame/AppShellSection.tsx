'use client';

import type { FC, PropsWithChildren, ReactNode } from 'react';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { usePorts } from '@supertool/lib/src/ports-context/ports-context';
import { AppShell } from '@supertool/widgets/src/app-frame/ui/AppShell';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';
import type { ToolLink } from '@supertool/widgets/src/app-frame/ui/tool-link';

import { updateLocale } from '../server-actions/profile';

interface Props extends PropsWithChildren {
  tools: ToolLink[];
  isSignedIn: boolean;
  userName?: string | undefined;
  navItemList: NavItem[];
  hasSettings: boolean;
  landingFooter?: ReactNode;
}

export const AppShellSection: FC<Props> = ({
  tools,
  isSignedIn,
  userName,
  navItemList,
  hasSettings,
  landingFooter,
  children,
}) => {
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
      tools={tools}
      navItemList={navItemList}
      userName={userName}
      footer={pathname === ROUTES.home ? landingFooter : undefined}
      onLocaleChange={handleLocaleChange}
      onOpenSettings={hasSettings ? handleOpenSettings : undefined}
      onSignOut={handleSignOut}
    >
      {children}
    </AppShell>
  );
};

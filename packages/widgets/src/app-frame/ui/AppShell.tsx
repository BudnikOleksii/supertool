'use client';

import type { FC, PropsWithChildren, ReactNode } from 'react';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import type { ToolRegistryEntry } from '@supertool/config/src/tools-registry/tools';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import type { NavItem } from './nav-item';

import { AppTopbar } from './app-shell/AppTopbar';
import { AppSidebar } from './app-shell/sidebar/AppSidebar';
import { SidebarProvider } from './app-shell/sidebar/SidebarProvider';
import { LocaleSwitcher } from './app-shell/switchers/LocaleSwitcher';
import { ThemeSwitcher } from './app-shell/switchers/ThemeSwitcher';
import { ToolNav } from './app-shell/ToolNav';
import styles from './AppShell.module.scss';

const EMPTY_NAV_ITEM_LIST: NavItem[] = [];

export interface AppShellProps extends PropsWithChildren {
  tools: ToolRegistryEntry[];
  navItemList?: NavItem[];
  userName?: string | undefined;
  footer?: ReactNode;
  onLocaleChange: (locale: LocaleCode) => void | Promise<void>;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

export const AppShell: FC<AppShellProps> = ({
  tools,
  navItemList = EMPTY_NAV_ITEM_LIST,
  userName,
  footer,
  onLocaleChange,
  onOpenSettings,
  onSignOut,
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();

  const handleLocaleChange = async (locale: LocaleCode) => {
    const href = `${pathname}${globalThis.location.search}`;

    await Promise.allSettled([onLocaleChange(locale)]);
    router.replace(href, { locale });
  };

  if (userName === undefined) {
    return (
      <div className={styles.shell}>
        <header className={styles.plainHeader}>
          <ToolNav tools={tools} />
          <div className={styles.plainActions}>
            <ThemeSwitcher />
            <LocaleSwitcher onLocaleChange={handleLocaleChange} />
          </div>
        </header>
        <main className={styles.main}>{children}</main>
        {footer !== undefined && <div className={styles.footer}>{footer}</div>}
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className={styles.appLayout}>
        <AppSidebar tools={tools} navItemList={navItemList} />
        <div className={styles.content}>
          <AppTopbar
            userName={userName}
            onLocaleChange={handleLocaleChange}
            onOpenSettings={onOpenSettings}
            onSignOut={onSignOut}
          />
          <main className={styles.main}>{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
};

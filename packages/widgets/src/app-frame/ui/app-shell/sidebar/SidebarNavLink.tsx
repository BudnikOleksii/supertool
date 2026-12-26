'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { cn } from '@supertool/ui/src/lib/utils';

import type { NavItem } from '../../nav-item';

import styles from './AppSidebar.module.scss';
import { useSidebar } from './sidebar-context';

interface Props {
  item: NavItem;
  isActive: boolean;
  isChild?: boolean;
}

const NAV_ICON_SIZE = 20;

export const SidebarNavLink: FC<Props> = ({ item, isActive, isChild = false }) => {
  const labelTranslate = useTranslations(`${I18N_NAMESPACE.appFrame}.labels`);
  const { isCollapsed, onCloseMobile } = useSidebar();

  const label = labelTranslate(item.labelKey);
  const className = cn(styles.navItem, isChild && styles.childItem);

  const content = (
    <>
      {item.Icon !== undefined && (
        <span className={styles.navIcon}>
          <item.Icon size={NAV_ICON_SIZE} aria-hidden="true" />
        </span>
      )}
      <span className={styles.navLabel}>{label}</span>
    </>
  );

  if (item.disabled === true) {
    return (
      <span
        className={cn(className, styles.disabled)}
        aria-disabled="true"
        aria-label={isCollapsed ? label : undefined}
        title={isCollapsed ? label : undefined}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      className={className}
      onClick={onCloseMobile}
      aria-current={isActive ? 'page' : undefined}
      aria-label={isCollapsed ? label : undefined}
      title={isCollapsed ? label : undefined}
    >
      {content}
    </Link>
  );
};

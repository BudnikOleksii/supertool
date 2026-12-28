import type { FC } from 'react';

import type { NavIconKey } from '../../nav-icon';

import { NAV_ICON_MAP } from '../../nav-icon';
import styles from './AppSidebar.module.scss';

interface Props {
  icon: NavIconKey | undefined;
}

const NAV_ICON_SIZE = 20;

export const NavItemIcon: FC<Props> = ({ icon }) => {
  if (icon === undefined) {
    return null;
  }

  const Icon = NAV_ICON_MAP[icon];

  return (
    <span className={styles.navIcon}>
      <Icon size={NAV_ICON_SIZE} aria-hidden="true" />
    </span>
  );
};

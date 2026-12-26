import type { NavIconKey } from './nav-icon';

export interface NavItem {
  href: string;
  labelKey: string;
  icon?: NavIconKey;
  children?: NavItem[];
  disabled?: boolean;
}

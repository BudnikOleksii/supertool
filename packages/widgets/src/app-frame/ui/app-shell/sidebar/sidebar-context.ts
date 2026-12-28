import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

interface SidebarContextValue {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onToggleMobile: () => void;
  onCloseMobile: () => void;
}

export const [SidebarContext, useSidebar] =
  createStrictContext<SidebarContextValue>('SidebarContext');

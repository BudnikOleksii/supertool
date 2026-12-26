'use client';

import type { FC, PropsWithChildren } from 'react';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { SidebarContext } from './sidebar-context';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export const SidebarProvider: FC<PropsWithChildren> = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    if (typeof globalThis.matchMedia !== 'function') {
      return;
    }

    const desktopQuery = globalThis.matchMedia(DESKTOP_MEDIA_QUERY);

    const closeOnDesktop = () => {
      if (desktopQuery.matches) {
        setIsMobileOpen(false);
      }
    };

    closeOnDesktop();
    desktopQuery.addEventListener('change', closeOnDesktop);

    return () => {
      desktopQuery.removeEventListener('change', closeOnDesktop);
    };
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setIsCollapsed((previous) => !previous);
  }, []);

  const handleToggleMobile = useCallback(() => {
    setIsMobileOpen((previous) => !previous);
  }, []);

  const handleCloseMobile = useCallback(() => {
    setIsMobileOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      isCollapsed,
      isMobileOpen,
      onToggleCollapse: handleToggleCollapse,
      onToggleMobile: handleToggleMobile,
      onCloseMobile: handleCloseMobile,
    }),
    [isCollapsed, isMobileOpen, handleToggleCollapse, handleToggleMobile, handleCloseMobile],
  );

  return <SidebarContext value={value}>{children}</SidebarContext>;
};

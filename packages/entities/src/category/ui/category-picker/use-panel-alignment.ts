import type { RefObject } from 'react';

import { useLayoutEffect } from 'react';

const checkFitsViewport = (element: HTMLElement): boolean =>
  element.getBoundingClientRect().right <= document.documentElement.clientWidth;

export const usePanelAlignment = (
  isOpen: boolean,
  panelRef: RefObject<HTMLDivElement | null>,
): void => {
  useLayoutEffect(() => {
    if (isOpen && panelRef.current !== null) {
      panelRef.current.dataset.align = checkFitsViewport(panelRef.current) ? 'start' : 'end';
    }
  }, [isOpen, panelRef]);
};

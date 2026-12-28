import type { RefObject } from 'react';

import { useEffect, useRef } from 'react';

export const useFocusAfterPending = (isPending: boolean): RefObject<HTMLButtonElement | null> => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    const isFocusLost = document.activeElement === document.body;

    if (wasPendingRef.current && isFocusLost) {
      buttonRef.current?.focus({ preventScroll: true });
    }

    wasPendingRef.current = isPending;
  }, [isPending]);

  return buttonRef;
};

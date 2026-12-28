import type { RefObject } from 'react';

import { useEffect, useRef } from 'react';

interface UseFocusAfterPendingParams {
  isPending: boolean;
  isEnabled: boolean;
}

export const useFocusAfterPending = ({
  isPending,
  isEnabled,
}: UseFocusAfterPendingParams): RefObject<HTMLButtonElement | null> => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    const isFocusLost = document.activeElement === document.body;

    if (wasPendingRef.current && !isPending && isEnabled && isFocusLost) {
      buttonRef.current?.focus({ preventScroll: true });
    }

    wasPendingRef.current = isPending;
  }, [isEnabled, isPending]);

  return buttonRef;
};

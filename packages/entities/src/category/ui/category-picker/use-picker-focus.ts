import type { KeyboardEvent } from 'react';

import { useCallback, useEffect, useRef } from 'react';

import { handleArrowNavigation } from './handle-arrow-navigation';

const LAST_INDEX_OFFSET = 1;

interface UsePickerFocusParams {
  isOpen: boolean;
  activeCategoryId: string | null;
  onToggle: () => void;
  onActivateCategory: (categoryId: string) => void;
}

export const usePickerFocus = ({
  isOpen,
  activeCategoryId,
  onToggle,
  onActivateCategory,
}: UsePickerFocusParams) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(isOpen);

  useEffect(() => {
    if (!isOpen || panelRef.current === null) {
      return;
    }

    const selectedList = panelRef.current.querySelectorAll<HTMLElement>(
      '[role="option"][aria-selected="true"]',
    );
    const selected = selectedList[selectedList.length - LAST_INDEX_OFFSET] ?? null;
    const firstOption = panelRef.current.querySelector<HTMLElement>('[role="option"]');

    (selected ?? firstOption)?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (wasOpenRef.current && !isOpen && document.activeElement === document.body) {
      triggerRef.current?.focus();
    }

    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const handlePanelKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onToggle();
        triggerRef.current?.focus();

        return;
      }

      if (panelRef.current !== null) {
        handleArrowNavigation(event, {
          pickerElement: panelRef.current,
          activeCategoryId,
          onActivateCategory,
        });
      }
    },
    [onToggle, activeCategoryId, onActivateCategory],
  );

  return { triggerRef, panelRef, handlePanelKeyDown };
};

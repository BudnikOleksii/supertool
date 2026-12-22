import type { KeyboardEvent } from 'react';

import { useCallback, useEffect, useRef } from 'react';

import { getKeyFocusTarget, OPTION_SELECTOR } from './get-key-focus-target';
import { useTypeahead } from './use-typeahead';

const LAST_INDEX = -1;
const PRINTABLE_KEY_LENGTH = 1;
const SPACE_KEY = ' ';

interface UsePickerFocusParams {
  isOpen: boolean;
  activeCategoryId: string | null;
  onOpen: () => void;
  onClose: () => void;
  onActivateCategory: (categoryId: string) => void;
}

const focusSelectedOption = (panelElement: HTMLElement | null): void => {
  const selectedList = [
    ...(panelElement?.querySelectorAll<HTMLElement>(`${OPTION_SELECTOR}[aria-selected="true"]`) ??
      []),
  ];
  const firstOption = panelElement?.querySelector<HTMLElement>(OPTION_SELECTOR);

  (selectedList.at(LAST_INDEX) ?? firstOption)?.focus();
};

const checkIsTypedCharacter = (key: string): boolean =>
  key.length === PRINTABLE_KEY_LENGTH && key !== SPACE_KEY;

const checkHasModifier = (event: KeyboardEvent): boolean =>
  event.ctrlKey || event.metaKey || event.altKey;

const useFocusOnToggle = (isOpen: boolean) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(isOpen);

  useEffect(() => {
    if (isOpen) {
      focusSelectedOption(panelRef.current);
    } else if (wasOpenRef.current && document.activeElement === document.body) {
      triggerRef.current?.focus();
    }

    wasOpenRef.current = isOpen;
  }, [isOpen]);

  return { triggerRef, panelRef };
};

export const usePickerFocus = ({
  isOpen,
  activeCategoryId,
  onOpen,
  onClose,
  onActivateCategory,
}: UsePickerFocusParams) => {
  const { triggerRef, panelRef } = useFocusOnToggle(isOpen);
  const findTypedOption = useTypeahead();

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== 'ArrowDown') {
        return;
      }

      event.preventDefault();

      if (isOpen) {
        focusSelectedOption(panelRef.current);
      } else {
        onOpen();
      }
    },
    [isOpen, onOpen, panelRef],
  );

  const moveFocus = useCallback(
    (event: KeyboardEvent, option: HTMLElement, panelElement: HTMLElement) => {
      const target = checkIsTypedCharacter(event.key)
        ? findTypedOption(event.key, option)
        : getKeyFocusTarget(event.key, option, { panelElement, activeCategoryId });

      if (target === null) {
        return;
      }

      event.preventDefault();
      target.focus();

      if (target.dataset.categoryId !== undefined) {
        onActivateCategory(target.dataset.categoryId);
      }
    },
    [activeCategoryId, findTypedOption, onActivateCategory],
  );

  const handlePanelKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        triggerRef.current?.focus();

        return;
      }

      if (
        event.target instanceof HTMLElement &&
        event.target.matches(OPTION_SELECTOR) &&
        panelRef.current !== null &&
        !checkHasModifier(event)
      ) {
        moveFocus(event, event.target, panelRef.current);
      }
    },
    [onClose, moveFocus, panelRef, triggerRef],
  );

  return { triggerRef, panelRef, handleTriggerKeyDown, handlePanelKeyDown };
};

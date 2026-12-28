import type { Dispatch, KeyboardEvent, SetStateAction } from 'react';

import { useCallback, useRef } from 'react';

import type { ComboboxOption } from './Combobox';

const FIRST_INDEX = 0;
const INDEX_OFFSET = 1;
const EMPTY_OPTION_COUNT = 0;
const OPENING_KEY_SET = new Set(['ArrowDown', 'Enter', ' ']);
const KEY_SET_IGNORED_WHILE_HELD = new Set(['Enter', ' ']);
const KEPT_ON_EMPTY_LIST_KEY_SET = new Set(['Escape', 'Tab']);

const getOpeningIndex = (optionList: ComboboxOption[], value: string | undefined): number => {
  const chosenIndex = optionList.findIndex((option) => option.value === value);

  return Math.max(chosenIndex, FIRST_INDEX);
};

interface UseComboboxKeyboardConfig {
  optionList: ComboboxOption[];
  filteredOptionList: ComboboxOption[];
  value: string | undefined;
  isDisabled: boolean;
  isOpen: boolean;
  highlightedIndex: number;
  setHighlightedIndex: Dispatch<SetStateAction<number>>;
  handleSelect: (value: string) => void;
  changeOpen: (isOpen: boolean) => void;
}

const useHeldOpeningKey = () => {
  const heldKeyRef = useRef<string | null>(null);

  const holdKey = useCallback((key: string) => {
    heldKeyRef.current = KEY_SET_IGNORED_WHILE_HELD.has(key) ? key : null;
  }, []);

  const checkIsStillHeld = useCallback((event: KeyboardEvent<HTMLInputElement>): boolean => {
    if (!event.repeat || event.key !== heldKeyRef.current) {
      heldKeyRef.current = null;
    }

    return heldKeyRef.current !== null;
  }, []);

  return { holdKey, checkIsStillHeld };
};

export const useComboboxKeyboard = ({
  optionList,
  filteredOptionList,
  value,
  isDisabled,
  isOpen,
  highlightedIndex,
  setHighlightedIndex,
  handleSelect,
  changeOpen,
}: UseComboboxKeyboardConfig) => {
  const { holdKey, checkIsStillHeld } = useHeldOpeningKey();

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isDisabled || isOpen || !OPENING_KEY_SET.has(event.key)) {
        return;
      }

      event.preventDefault();
      holdKey(event.key);
      if (optionList.length > EMPTY_OPTION_COUNT) {
        setHighlightedIndex(getOpeningIndex(optionList, value));
      }
      changeOpen(true);
    },
    [optionList, value, isDisabled, isOpen, setHighlightedIndex, holdKey, changeOpen],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (checkIsStillHeld(event)) {
        event.preventDefault();
        return;
      }

      const optionCount = filteredOptionList.length;

      const keyActionMap: Record<string, () => void> = {
        ArrowDown: () => setHighlightedIndex((prev) => (prev + INDEX_OFFSET) % optionCount),
        ArrowUp: () =>
          setHighlightedIndex((prev) =>
            prev <= FIRST_INDEX ? optionCount - INDEX_OFFSET : prev - INDEX_OFFSET,
          ),
        Home: () => setHighlightedIndex(FIRST_INDEX),
        End: () => setHighlightedIndex(optionCount - INDEX_OFFSET),
        Enter: () => {
          const option = filteredOptionList[highlightedIndex];
          if (option) {
            handleSelect(option.value);
          }
        },
        Escape: () => changeOpen(false),
        Tab: () => {},
      };

      const action = keyActionMap[event.key];
      const isNavigationOnEmptyList =
        optionCount === EMPTY_OPTION_COUNT && !KEPT_ON_EMPTY_LIST_KEY_SET.has(event.key);
      if (action && !isNavigationOnEmptyList) {
        event.preventDefault();
        action();
      }
    },
    [
      filteredOptionList,
      highlightedIndex,
      setHighlightedIndex,
      handleSelect,
      checkIsStillHeld,
      changeOpen,
    ],
  );

  return { handleKeyDown, handleTriggerKeyDown };
};

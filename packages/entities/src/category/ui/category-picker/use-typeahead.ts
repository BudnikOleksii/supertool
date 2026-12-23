import { useCallback, useRef } from 'react';

import { findTypeaheadIndex } from './find-typeahead-index';
import { LISTBOX_SELECTOR, OPTION_SELECTOR } from './get-key-focus-target';

const TYPEAHEAD_TIMEOUT_MS = 500;
const NO_TIME = 0;
const PRINTABLE_KEY_LENGTH = 1;
const SPACE_KEY = ' ';

export const useTypeahead = () => {
  const queryRef = useRef({ text: '', typedAt: NO_TIME });

  const checkIsSearching = useCallback(
    (): boolean => Date.now() - queryRef.current.typedAt < TYPEAHEAD_TIMEOUT_MS,
    [],
  );

  const checkIsTypedCharacter = useCallback(
    (key: string): boolean =>
      key.length === PRINTABLE_KEY_LENGTH && (key !== SPACE_KEY || checkIsSearching()),
    [checkIsSearching],
  );

  const findTypedOption = useCallback(
    (character: string, option: HTMLElement): HTMLElement | null => {
      const text = checkIsSearching() ? `${queryRef.current.text}${character}` : character;
      const listbox = option.closest(LISTBOX_SELECTOR);
      const optionList = [...(listbox?.querySelectorAll<HTMLElement>(OPTION_SELECTOR) ?? [])];

      queryRef.current = { text, typedAt: Date.now() };

      const targetIndex = findTypeaheadIndex({
        labelList: optionList.map((candidate) => candidate.textContent),
        query: text,
        currentIndex: optionList.indexOf(option),
      });

      return optionList[targetIndex] ?? null;
    },
    [checkIsSearching],
  );

  return { checkIsTypedCharacter, findTypedOption };
};

import { useCallback, useRef } from 'react';

import { findTypeaheadIndex } from './find-typeahead-index';
import { LISTBOX_SELECTOR, OPTION_SELECTOR } from './get-key-focus-target';

const TYPEAHEAD_TIMEOUT_MS = 500;
const NO_TIME = 0;

export const useTypeahead = () => {
  const queryRef = useRef({ text: '', typedAt: NO_TIME });

  return useCallback((character: string, option: HTMLElement): HTMLElement | null => {
    const typedAt = Date.now();
    const isContinued = typedAt - queryRef.current.typedAt < TYPEAHEAD_TIMEOUT_MS;
    const text = isContinued ? `${queryRef.current.text}${character}` : character;
    const listbox = option.closest(LISTBOX_SELECTOR);
    const optionList = [...(listbox?.querySelectorAll<HTMLElement>(OPTION_SELECTOR) ?? [])];

    queryRef.current = { text, typedAt };

    const targetIndex = findTypeaheadIndex({
      labelList: optionList.map((candidate) => candidate.textContent),
      query: text,
      currentIndex: optionList.indexOf(option),
    });

    return optionList[targetIndex] ?? null;
  }, []);
};

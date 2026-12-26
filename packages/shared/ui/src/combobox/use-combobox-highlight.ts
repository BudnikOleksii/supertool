import { useCallback, useEffect, useState } from 'react';

const NO_HIGHLIGHT = -1;

export const FIRST_INDEX = 0;

export const useComboboxHighlight = () => {
  const [highlightedIndex, setHighlightedIndex] = useState(NO_HIGHLIGHT);
  const [listElement, setListElement] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (highlightedIndex === NO_HIGHLIGHT) {
      return;
    }

    const optionElement = listElement?.children[highlightedIndex];
    if (optionElement instanceof HTMLElement) {
      optionElement.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, listElement]);

  const resetHighlight = useCallback(() => {
    setHighlightedIndex(NO_HIGHLIGHT);
  }, []);

  return { highlightedIndex, setHighlightedIndex, setListElement, resetHighlight };
};

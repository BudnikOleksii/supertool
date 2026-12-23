import { useCallback, useState } from 'react';

import { useDebouncedCallback } from '@supertool/lib/src/debounce/use-debounced-callback';

import { SEARCH_DEBOUNCE_MS } from '../constants';

interface UseSearchFieldParams {
  urlSearch: string;
  onSearchChange: (value: string) => void;
  onClear: () => void;
}

interface SearchFieldState {
  term: string;
  isUnsent: boolean;
  followedSearch: string;
  sentSearchList: string[];
}

const NEXT_INDEX_OFFSET = 1;

const getStateAfterSend = (state: SearchFieldState, value: string): SearchFieldState => {
  const sentSearch = value.trim();

  return {
    ...state,
    isUnsent: false,
    sentSearchList:
      sentSearch === state.followedSearch ? [] : [...state.sentSearchList, sentSearch],
  };
};

const getStateAfterUrlChange = (state: SearchFieldState, urlSearch: string): SearchFieldState => {
  if (urlSearch === state.term.trim()) {
    return { ...state, followedSearch: urlSearch, sentSearchList: [] };
  }

  if (state.sentSearchList.includes(urlSearch)) {
    const arrivedIndex = state.sentSearchList.lastIndexOf(urlSearch);

    return {
      ...state,
      followedSearch: urlSearch,
      sentSearchList: state.sentSearchList.slice(arrivedIndex + NEXT_INDEX_OFFSET),
    };
  }

  return { term: urlSearch, isUnsent: false, followedSearch: urlSearch, sentSearchList: [] };
};

export const useSearchField = ({ urlSearch, onSearchChange, onClear }: UseSearchFieldParams) => {
  const [state, setState] = useState<SearchFieldState>({
    term: urlSearch,
    isUnsent: false,
    followedSearch: urlSearch,
    sentSearchList: [],
  });

  if (state.followedSearch !== urlSearch) {
    setState(getStateAfterUrlChange(state, urlSearch));
  }

  const sendAfterDebounce = useDebouncedCallback((value: string) => {
    if (!state.isUnsent) {
      return;
    }

    setState((current) => getStateAfterSend(current, value));
    onSearchChange(value);
  }, SEARCH_DEBOUNCE_MS);

  const handleTermChange = useCallback(
    (value: string) => {
      setState((current) => ({ ...current, term: value, isUnsent: true }));
      sendAfterDebounce(value);
    },
    [sendAfterDebounce],
  );

  const handleClear = useCallback(() => {
    setState((current) => getStateAfterSend({ ...current, term: '' }, ''));
    onClear();
  }, [onClear]);

  return { searchTerm: state.term, handleTermChange, handleClear };
};

import { useCallback, useRef, useState } from 'react';

const OUTSIDE_PRESS_REASON = 'outside-press';

interface UseComboboxSearchConfig {
  onClose: () => void;
  onSearchChange: () => void;
}

export const useComboboxSearch = ({ onClose, onSearchChange }: UseComboboxSearchConfig) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const isClosedByOutsidePressRef = useRef(false);

  const setSearch = useCallback(
    (value: string) => {
      setSearchText(value);
      onSearchChange();
    },
    [onSearchChange],
  );

  const changeOpen = useCallback(
    (nextIsOpen: boolean, reason?: string) => {
      isClosedByOutsidePressRef.current = !nextIsOpen && reason === OUTSIDE_PRESS_REASON;
      setIsOpen(nextIsOpen);
      if (!nextIsOpen) {
        setSearchText('');
        onClose();
      }
    },
    [onClose],
  );

  const checkShouldReturnFocus = useCallback(() => !isClosedByOutsidePressRef.current, []);

  return { isOpen, changeOpen, search: searchText, setSearch, inputRef, checkShouldReturnFocus };
};

import { useCallback, useMemo, useState } from 'react';

import {
  checkAreAllSelected,
  getVisibleSelection,
  toggleAllVisible,
  toggleSelection,
} from '../../model/selection';

interface UseTransactionSelectionParams {
  visibleIdList: string[];
  onOverCap: () => void;
}

interface UseTransactionSelectionResult {
  selectedIdSet: ReadonlySet<string>;
  areAllVisibleSelected: boolean;
  handleToggleSelection: (id: string) => void;
  handleClearSelection: () => void;
  handleSelectAllVisible: () => void;
}

export const useTransactionSelection = ({
  visibleIdList,
  onOverCap,
}: UseTransactionSelectionParams): UseTransactionSelectionResult => {
  const [storedIdSet, setStoredIdSet] = useState<ReadonlySet<string>>(new Set());
  const selectedIdSet = useMemo(
    () => getVisibleSelection(storedIdSet, visibleIdList),
    [storedIdSet, visibleIdList],
  );

  const applyChange = useCallback(
    (change: ReturnType<typeof toggleSelection>) => {
      setStoredIdSet(change.selectedIdSet);

      if (change.isOverCap) {
        onOverCap();
      }
    },
    [onOverCap],
  );

  const handleToggleSelection = useCallback(
    (id: string) => {
      applyChange(toggleSelection(selectedIdSet, id));
    },
    [applyChange, selectedIdSet],
  );

  const handleClearSelection = useCallback(() => {
    setStoredIdSet(new Set());
  }, []);

  const handleSelectAllVisible = useCallback(() => {
    applyChange(toggleAllVisible(selectedIdSet, visibleIdList));
  }, [applyChange, selectedIdSet, visibleIdList]);

  return {
    selectedIdSet,
    areAllVisibleSelected: checkAreAllSelected(visibleIdList, selectedIdSet),
    handleToggleSelection,
    handleClearSelection,
    handleSelectAllVisible,
  };
};

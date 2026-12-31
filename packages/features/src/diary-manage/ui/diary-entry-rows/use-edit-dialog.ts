import { useState } from 'react';

import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const useEditDialog = () => {
  const [entry, setEntry] = useState<DiaryEntryResponseDto | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openDialog = (nextEntry: DiaryEntryResponseDto): void => {
    setEntry(nextEntry);
    setIsOpen(true);
  };

  const closeDialog = (): void => {
    setIsOpen(false);
  };

  return { entry, isOpen, openDialog, closeDialog };
};

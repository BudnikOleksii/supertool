import { useCallback, useMemo, useState } from 'react';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const useFormState = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [dish, setDish] = useState<DishResponseDto | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);

  const openForm = useCallback((nextDish: DishResponseDto | null): void => {
    setDish(nextDish);
    setErrorCode(null);
    setSavedName(null);
    setIsOpen(true);
  }, []);

  const clearSavedName = useCallback((): void => {
    setSavedName(null);
  }, []);

  const closeForm = (): void => {
    setIsOpen(false);
  };

  const finishSave = (name: string): void => {
    setIsOpen(false);
    setSavedName(name);
  };

  const contextValue = useMemo(
    () => ({ savedName, openForm, clearSavedName }),
    [savedName, openForm, clearSavedName],
  );

  return { contextValue, isOpen, dish, errorCode, setErrorCode, closeForm, finishSave };
};

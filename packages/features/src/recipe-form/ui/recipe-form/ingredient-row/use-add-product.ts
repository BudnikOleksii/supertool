import { useRef, useState, useTransition } from 'react';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { AddProductAction } from '../../../api/create-add-product-action';

interface UseAddProductParams {
  addAction: AddProductAction;
  onAdded: (dish: DishResponseDto) => void;
}

export const useAddProduct = ({ addAction, onAdded }: UseAddProductParams) => {
  const isAddingRef = useRef(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const dismissError = (): void => {
    setErrorCode(null);
  };

  const add = (values: DishFormValues): void => {
    if (isAddingRef.current) {
      return;
    }

    isAddingRef.current = true;
    dismissError();
    startTransition(async () => {
      const result = await requestAction(async () => addAction(values));
      isAddingRef.current = false;

      if (result.status === 'error') {
        setErrorCode(result.code);
        return;
      }

      onAdded(result.dish);
    });
  };

  return { errorCode, isPending, dismissError, add };
};

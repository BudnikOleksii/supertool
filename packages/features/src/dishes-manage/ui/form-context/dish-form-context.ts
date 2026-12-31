import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

interface DishFormContextValue {
  savedName: string | null;
  openForm: (dish: DishResponseDto | null) => void;
  clearSavedName: () => void;
}

export const [DishFormContext, useDishFormContext] =
  createStrictContext<DishFormContextValue>('DishFormContext');

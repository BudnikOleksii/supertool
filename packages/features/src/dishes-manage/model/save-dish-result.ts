import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

import type { DishListPlace } from './parse-dishes-search-params';

export type SaveDishResult =
  | { status: 'success'; place: DishListPlace }
  | { status: 'error'; code: AppErrorCode; message?: string };

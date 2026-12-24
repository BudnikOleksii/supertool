import type { DefaultCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type DefaultCategoriesResult =
  | { status: 'success'; result: DefaultCategoriesResponseDto }
  | { status: 'error'; code: AppErrorCode; message?: string };

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export interface ChangeDiaryFailure {
  status: 'error';
  code: AppErrorCode;
  message?: string;
  storedDish?: DishResponseDto;
}

export type ChangeDiaryResult = { status: 'success'; isDayOver: boolean } | ChangeDiaryFailure;

import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type ActionState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; code: AppErrorCode; message?: string };

export const INITIAL_ACTION_STATE: ActionState = { status: 'idle' };

import { unstable_rethrow } from 'next/navigation';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

const requestAction = async (action: () => Promise<ActionState>): Promise<ActionState> => {
  try {
    return await action();
  } catch (error) {
    unstable_rethrow(error);

    return { status: 'error', code: UNKNOWN_ERROR_CODE };
  }
};

export const fetchActionErrorCode = async (
  action: () => Promise<ActionState>,
): Promise<string | null> => {
  const result = await requestAction(action);

  if (result.status === 'success') {
    return null;
  }

  return result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE;
};

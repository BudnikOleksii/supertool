import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

export const fetchActionErrorCode = async (
  action: () => Promise<ActionState>,
): Promise<string | null> => {
  const result = await requestAction(action);

  if (result.status === 'success') {
    return null;
  }

  return result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE;
};

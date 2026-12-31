import { unstable_rethrow } from 'next/navigation';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

interface RequestFailure {
  status: 'error';
  code: typeof UNKNOWN_ERROR_CODE;
}

export const requestAction = async <TResult>(
  action: () => Promise<TResult>,
): Promise<TResult | RequestFailure> => {
  try {
    return await action();
  } catch (error) {
    unstable_rethrow(error);

    return { status: 'error', code: UNKNOWN_ERROR_CODE };
  }
};

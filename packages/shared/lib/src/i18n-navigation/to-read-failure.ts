import { ROUTES } from '@supertool/config/src/routes/routes';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { redirect } from './navigation';

export interface ReadFailure {
  status: 'error';
}

export const toReadFailure = (error: unknown, locale: string): ReadFailure => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  if (error.code === ErrorCode.Unauthorized) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  return { status: 'error' };
};

import { getLocale } from 'next-intl/server';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export interface ReadFailure {
  status: 'error';
}

export const resolveReadFailure = async (error: unknown): Promise<ReadFailure> => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  if (error.code === ErrorCode.Unauthorized) {
    return redirect({ href: ROUTES.signIn, locale: await getLocale() });
  }

  return { status: 'error' };
};

'use client';

import type { TranslationValues, useTranslations } from 'next-intl';
import type { FC } from 'react';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { SessionExpiredMessage } from './SessionExpiredMessage';

type TranslateError = ReturnType<typeof useTranslations>;

interface Props {
  code: string;
  translateError: TranslateError;
  values?: TranslationValues;
  fallbackKey?: string;
}

export const ActionErrorMessage: FC<Props> = ({
  code,
  translateError,
  values,
  fallbackKey = UNKNOWN_ERROR_CODE,
}) => {
  if (code === ErrorCode.Unauthorized) {
    return <SessionExpiredMessage />;
  }

  return translateError.has(code) ? translateError(code, values) : translateError(fallbackKey);
};

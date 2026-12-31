import { useState, useTransition } from 'react';

import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { ChangeDiaryFailure, ChangeDiaryResult } from '../../model/change-diary-result';

interface DiaryChange {
  request: () => Promise<ChangeDiaryResult>;
  onChanged: (isDayOver: boolean) => void;
  onFailed?: (failure: ChangeDiaryFailure) => void;
}

export const useDiaryChange = () => {
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const clearError = (): void => {
    setErrorCode(null);
  };

  const requestChange = ({ request, onChanged, onFailed }: DiaryChange): void => {
    clearError();
    startTransition(async () => {
      const result = await requestAction(request);

      if (result.status === 'error') {
        setErrorCode(result.code);
        onFailed?.(result);
        return;
      }

      onChanged(result.isDayOver);
    });
  };

  return { errorCode, isPending, clearError, requestChange };
};

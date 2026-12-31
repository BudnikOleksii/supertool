import { useState, useTransition } from 'react';

import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { ChangeDiaryResult } from '../../model/change-diary-result';

interface UseDiaryChangeParams {
  onChanged: (isDayOver: boolean) => void;
}

export const useDiaryChange = ({ onChanged }: UseDiaryChangeParams) => {
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const clearError = (): void => {
    setErrorCode(null);
  };

  const requestChange = (request: () => Promise<ChangeDiaryResult>): void => {
    clearError();
    startTransition(async () => {
      const result = await requestAction(request);

      if (result.status === 'error') {
        setErrorCode(result.code);
        return;
      }

      onChanged(result.isDayOver);
    });
  };

  return { errorCode, isPending, clearError, requestChange };
};

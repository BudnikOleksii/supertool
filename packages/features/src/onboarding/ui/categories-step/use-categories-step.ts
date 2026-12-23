import { useCallback, useState, useTransition } from 'react';

import type {
  DefaultCategoriesResponseDto,
  TransactionImportResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { AssignDefaultCategoriesAction } from '../../api/create-assign-default-categories-action';
import type { CompleteOnboardingAction } from '../../api/create-complete-onboarding-action';

type OnboardingErrorCode = ErrorCode | typeof UNKNOWN_ERROR_CODE;

interface UnknownErrorState {
  status: 'error';
  code: OnboardingErrorCode;
}

const buildUnknownError = (): UnknownErrorState => ({ status: 'error', code: UNKNOWN_ERROR_CODE });

interface UseCategoriesStepParams {
  assignDefaultsAction: AssignDefaultCategoriesAction;
  completeAction: CompleteOnboardingAction;
  onCompleted: () => void;
}

export const useCategoriesStep = ({
  assignDefaultsAction,
  completeAction,
  onCompleted,
}: UseCategoriesStepParams) => {
  const [isActionPending, startTransition] = useTransition();
  const [defaultsResult, setDefaultsResult] = useState<DefaultCategoriesResponseDto | null>(null);
  const [report, setReport] = useState<TransactionImportResponseDto | null>(null);
  const [isImportPending, setIsImportPending] = useState(false);
  const [errorCode, setErrorCode] = useState<OnboardingErrorCode | null>(null);

  const handleAssignDefaults = useCallback(() => {
    startTransition(async () => {
      setErrorCode(null);

      const result = await assignDefaultsAction().catch(buildUnknownError);

      if (result.status === 'error') {
        setErrorCode(result.code);

        return;
      }

      setDefaultsResult(result.result);
    });
  }, [assignDefaultsAction]);

  const handleComplete = useCallback(() => {
    startTransition(async () => {
      setErrorCode(null);

      const result = await completeAction().catch(buildUnknownError);

      if (result.status === 'error') {
        setErrorCode(result.code);

        return;
      }

      onCompleted();
    });
  }, [completeAction, onCompleted]);

  return {
    isPending: isActionPending || isImportPending,
    isActionPending,
    report,
    defaultsResult,
    errorCode,
    hasCategoriesReady: defaultsResult !== null || report !== null,
    handleAssignDefaults,
    handleComplete,
    handleImportPendingChange: setIsImportPending,
    handleImported: setReport,
  };
};

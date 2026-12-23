import { useCallback, useState, useTransition } from 'react';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  DefaultCategoriesResponseDto,
  TransactionImportResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import { assignDefaultCategories } from '../../../../../../actions/assign-default-categories';
import { completeOnboarding } from '../../../../../../actions/complete-onboarding';

type OnboardingErrorCode = ErrorCode | typeof UNKNOWN_ERROR_CODE;

interface UnknownErrorState {
  status: 'error';
  code: OnboardingErrorCode;
}

const buildUnknownError = (): UnknownErrorState => ({ status: 'error', code: UNKNOWN_ERROR_CODE });

export const useCategoriesStep = () => {
  const router = useRouter();
  const [isActionPending, startTransition] = useTransition();
  const [defaultsResult, setDefaultsResult] = useState<DefaultCategoriesResponseDto | null>(null);
  const [report, setReport] = useState<TransactionImportResponseDto | null>(null);
  const [isImportPending, setIsImportPending] = useState(false);
  const [errorCode, setErrorCode] = useState<OnboardingErrorCode | null>(null);

  const handleAssignDefaults = useCallback(() => {
    startTransition(async () => {
      setErrorCode(null);

      const result = await assignDefaultCategories().catch(buildUnknownError);

      if (result.status === 'error') {
        setErrorCode(result.code);

        return;
      }

      setDefaultsResult(result.result);
    });
  }, []);

  const handleComplete = useCallback(() => {
    startTransition(async () => {
      setErrorCode(null);

      const result = await completeOnboarding().catch(buildUnknownError);

      if (result.status === 'error') {
        setErrorCode(result.code);

        return;
      }

      router.replace(ROUTES.dashboard);
    });
  }, [router]);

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

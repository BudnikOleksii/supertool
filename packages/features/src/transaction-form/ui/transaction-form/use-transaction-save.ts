import { useLocale } from 'next-intl';
import { useActionState, useCallback, useRef, useTransition } from 'react';

import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';

import type {
  FormProgress,
  FormRequest,
  TransactionFormTarget,
  TransactionSave,
} from './send-form-request';

import { parseListPeriod } from '../../model/parse-list-period';
import { sendFormRequest } from './send-form-request';

const INITIAL_PROGRESS: FormProgress = { result: INITIAL_ACTION_STATE, lastSaved: null };

export interface UseTransactionSaveParams {
  view: TransactionViewParams;
  listQuery: Record<string, string>;
  target: TransactionFormTarget;
  onDoneWithoutAnswer: (firstPageQuery: Record<string, string>) => void;
}

export const useTransactionSave = ({
  view,
  listQuery,
  target,
  onDoneWithoutAnswer,
}: UseTransactionSaveParams) => {
  const locale = useLocale();
  const isSavingRef = useRef(false);
  const isLeavingRef = useRef(false);

  const [{ result, lastSaved }, submitRequest] = useActionState(
    async (previous: FormProgress, request: FormRequest): Promise<FormProgress> => {
      const place = { view, listPeriod: parseListPeriod(listQuery), locale };

      try {
        return await sendFormRequest(previous, request, { target, place, onDoneWithoutAnswer });
      } finally {
        (request.kind === 'save' ? isSavingRef : isLeavingRef).current = false;
      }
    },
    INITIAL_PROGRESS,
  );
  const { visibleState, dismissMessage } = useDismissibleState(result);

  const [isPending, startTransition] = useTransition();

  const handleFormSubmit = useCallback(
    (save: TransactionSave) => {
      if (isSavingRef.current) {
        return;
      }

      isSavingRef.current = true;
      startTransition(() => {
        submitRequest({ kind: 'save', ...save });
      });
    },
    [submitRequest, startTransition],
  );

  const handleDoneClick = useCallback(() => {
    if (isLeavingRef.current) {
      return;
    }

    isLeavingRef.current = true;
    startTransition(() => {
      submitRequest({ kind: 'openLastSaved' });
    });
  }, [submitRequest, startTransition]);

  return {
    result,
    hasSaved: lastSaved !== null,
    visibleState,
    isPending,
    dismissMessage,
    checkIsLeaving: () => isLeavingRef.current,
    handleFormSubmit,
    handleDoneClick,
  };
};

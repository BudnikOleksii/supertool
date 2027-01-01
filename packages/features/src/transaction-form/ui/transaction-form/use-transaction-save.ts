import { useLocale } from 'next-intl';
import { useActionState, useCallback, useRef, useTransition } from 'react';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type {
  AfterSave,
  CreateTransactionAction,
} from '../../api/create-create-transaction-action';
import type { UpdateTransactionAction } from '../../api/create-update-transaction-action';
import type { TransactionFormValues } from '../../model/transaction-form-schema';
import type { TransactionFormState } from '../../model/transaction-form-state';

import { parseListPeriod } from '../../model/parse-list-period';

interface CreateTarget {
  createAction: CreateTransactionAction;
  copyFrom?: TransactionResponseDto | undefined;
}

interface UpdateTarget {
  updateAction: UpdateTransactionAction;
  transaction: TransactionResponseDto;
}

export type TransactionFormTarget = CreateTarget | UpdateTarget;

interface TransactionSave {
  values: TransactionFormValues;
  afterSave: AfterSave;
}

interface UseTransactionSaveParams {
  view: TransactionViewParams;
  listQuery: Record<string, string>;
  target: TransactionFormTarget;
}

export const useTransactionSave = ({ view, listQuery, target }: UseTransactionSaveParams) => {
  const locale = useLocale();
  const isSavingRef = useRef(false);

  const [state, submitAction] = useActionState(
    async (
      _previousState: TransactionFormState,
      { values, afterSave }: TransactionSave,
    ): Promise<TransactionFormState> => {
      const input = { values, view, listPeriod: parseListPeriod(listQuery), locale };

      try {
        return await requestAction<TransactionFormState>(async () =>
          'transaction' in target
            ? target.updateAction({ id: target.transaction.id, ...input })
            : target.createAction({ ...input, afterSave }),
        );
      } finally {
        isSavingRef.current = false;
      }
    },
    INITIAL_ACTION_STATE,
  );
  const { visibleState, dismissMessage } = useDismissibleState(state);

  const [isPending, startTransition] = useTransition();

  const handleFormSubmit = useCallback(
    (save: TransactionSave) => {
      if (isSavingRef.current) {
        return;
      }

      isSavingRef.current = true;
      startTransition(() => {
        submitAction(save);
      });
    },
    [submitAction, startTransition],
  );

  return { state, visibleState, isPending, dismissMessage, handleFormSubmit };
};

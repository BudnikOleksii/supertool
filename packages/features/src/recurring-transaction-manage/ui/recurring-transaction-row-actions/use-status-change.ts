import type { RefObject } from 'react';

import { useState, useTransition } from 'react';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

import { useFocusAfterPending } from './use-focus-after-pending';

interface UseStatusChangeParams {
  changeAction: (input: ManageRecurringTransactionInput) => Promise<ActionState>;
  input: ManageRecurringTransactionInput;
}

interface UseStatusChangeResult {
  buttonRef: RefObject<HTMLButtonElement | null>;
  isPending: boolean;
  errorCode: string | null;
  handleChange: () => void;
}

export const useStatusChange = ({
  changeAction,
  input,
}: UseStatusChangeParams): UseStatusChangeResult => {
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const buttonRef = useFocusAfterPending({ isPending, isEnabled: true });

  const handleChange = (): void => {
    setErrorCode(null);
    startTransition(async () => {
      const result = await changeAction(input);

      if (result.status !== 'success') {
        setErrorCode(result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE);
      }
    });
  };

  return { buttonRef, isPending, errorCode, handleChange };
};

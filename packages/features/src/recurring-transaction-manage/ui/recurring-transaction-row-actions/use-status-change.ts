import type { RefObject } from 'react';

import { useState, useTransition } from 'react';

import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';

import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

import { fetchActionErrorCode } from './fetch-action-error-code';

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
  const buttonRef = useFocusAfterPending(isPending);

  const handleChange = (): void => {
    setErrorCode(null);
    startTransition(async () => {
      setErrorCode(await fetchActionErrorCode(() => changeAction(input)));
    });
  };

  return { buttonRef, isPending, errorCode, handleChange };
};

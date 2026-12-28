import 'server-only';
import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { RecurringTransactionListPlace } from '../../model/manage-recurring-transaction-input';

import { showListAfterChange } from '../show-list-after-change/show-list-after-change';

interface ChangeStatusParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  place: RecurringTransactionListPlace;
  requestChange: () => Promise<RecurringTransactionResponseDto>;
}

type ChangeResult =
  | { status: 'changed'; changedRule: RecurringTransactionResponseDto }
  | ReturnType<typeof toActionState>;

const readChange = async (
  requestChange: ChangeStatusParams['requestChange'],
): Promise<ChangeResult> => {
  try {
    return { status: 'changed', changedRule: await requestChange() };
  } catch (error) {
    return toActionState(error);
  }
};

export const changeStatus = async ({
  recurringTransactionsApi,
  place,
  requestChange,
}: ChangeStatusParams): Promise<ActionState> => {
  const result = await readChange(requestChange);

  if (result.status !== 'changed') {
    return result;
  }

  return showListAfterChange({ recurringTransactionsApi, place, changedRule: result.changedRule });
};

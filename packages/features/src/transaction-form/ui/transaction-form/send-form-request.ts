import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type {
  AfterSave,
  CreateTransactionAction,
} from '../../api/create-create-transaction-action';
import type { OpenSavedTransactionAction } from '../../api/create-open-saved-transaction-action';
import type { UpdateTransactionAction } from '../../api/create-update-transaction-action';
import type { TransactionFormValues } from '../../model/transaction-form-schema';
import type { SavedTransaction, TransactionFormState } from '../../model/transaction-form-state';

import { buildSavedTransactionQuery } from '../../model/build-saved-transaction-query';

interface CreateTarget {
  createAction: CreateTransactionAction;
  openSavedAction: OpenSavedTransactionAction;
  copyFrom?: TransactionResponseDto | undefined;
}

interface UpdateTarget {
  updateAction: UpdateTransactionAction;
  transaction: TransactionResponseDto;
}

export type TransactionFormTarget = CreateTarget | UpdateTarget;

export interface TransactionSave {
  values: TransactionFormValues;
  afterSave: AfterSave;
}

export type FormRequest = ({ kind: 'save' } & TransactionSave) | { kind: 'openLastSaved' };

export interface FormProgress {
  result: TransactionFormState;
  lastSaved: SavedTransaction | null;
}

interface RequestContext {
  target: TransactionFormTarget;
  place: { view: TransactionViewParams; listPeriod: ListPeriodFromAddress; locale: string };
  onDoneWithoutAnswer: (firstPageQuery: Record<string, string>) => void;
}

const sendSave = (
  { values, afterSave }: TransactionSave,
  { target, place }: RequestContext,
): Promise<TransactionFormState> =>
  requestAction<TransactionFormState>(async () =>
    'transaction' in target
      ? target.updateAction({ id: target.transaction.id, values, ...place })
      : target.createAction({ values, ...place, afterSave }),
  );

const openSaved = async (
  { id, date, type }: SavedTransaction,
  { target, place, onDoneWithoutAnswer }: RequestContext,
): Promise<void> => {
  if ('transaction' in target) {
    return;
  }

  await requestAction(async () =>
    target.openSavedAction({ transaction: { id, date, type }, ...place }),
  );
  onDoneWithoutAnswer(
    buildSavedTransactionQuery({
      date,
      listPeriod: place.listPeriod,
      view: place.view,
      page: FIRST_PAGE,
    }),
  );
};

export const sendFormRequest = async (
  previous: FormProgress,
  request: FormRequest,
  context: RequestContext,
): Promise<FormProgress> => {
  if (request.kind === 'save') {
    const result = await sendSave(request, context);

    return {
      result,
      lastSaved: result.status === 'saved' ? result.transaction : previous.lastSaved,
    };
  }

  if (previous.lastSaved !== null) {
    await openSaved(previous.lastSaved, context);
  }

  return previous;
};

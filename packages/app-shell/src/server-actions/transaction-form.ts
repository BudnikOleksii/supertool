'use server';

import type { CreateTransactionInput } from '@supertool/features/src/transaction-form/api/create-create-transaction-action';
import { createCreateTransactionAction } from '@supertool/features/src/transaction-form/api/create-create-transaction-action';
import type { OpenSavedTransactionInput } from '@supertool/features/src/transaction-form/api/create-open-saved-transaction-action';
import { createOpenSavedTransactionAction } from '@supertool/features/src/transaction-form/api/create-open-saved-transaction-action';
import type { UpdateTransactionInput } from '@supertool/features/src/transaction-form/api/create-update-transaction-action';
import { createUpdateTransactionAction } from '@supertool/features/src/transaction-form/api/create-update-transaction-action';
import type { TransactionFormState } from '@supertool/features/src/transaction-form/model/transaction-form-state';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const createTransaction = async (
  input: CreateTransactionInput,
): Promise<TransactionFormState> => createCreateTransactionAction(await createServerPorts())(input);

export const updateTransaction = async (input: UpdateTransactionInput): Promise<ActionState> =>
  createUpdateTransactionAction(await createServerPorts())(input);

export const openSavedTransaction = async (input: OpenSavedTransactionInput): Promise<never> =>
  createOpenSavedTransactionAction(await createServerPorts())(input);

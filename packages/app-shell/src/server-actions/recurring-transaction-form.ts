'use server';

import type { CreateRecurringTransactionInput } from '@supertool/features/src/recurring-transaction-form/api/create-create-recurring-transaction-action';
import { createCreateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-create-recurring-transaction-action';
import type { UpdateRecurringTransactionInput } from '@supertool/features/src/recurring-transaction-form/api/create-update-recurring-transaction-action';
import { createUpdateRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-form/api/create-update-recurring-transaction-action';
import type { RecurringTransactionFormState } from '@supertool/features/src/recurring-transaction-form/model/recurring-transaction-form-state';

import { createServerPorts } from '../composition/create-server-ports';

export const createRecurringTransaction = async (
  input: CreateRecurringTransactionInput,
): Promise<RecurringTransactionFormState> =>
  createCreateRecurringTransactionAction(await createServerPorts())(input);

export const updateRecurringTransaction = async (
  input: UpdateRecurringTransactionInput,
): Promise<RecurringTransactionFormState> =>
  createUpdateRecurringTransactionAction(await createServerPorts())(input);

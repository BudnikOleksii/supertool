'use server';

import type { DeleteTransactionInput } from '@supertool/features/src/transaction-delete/api/create-delete-transaction-action';
import { createDeleteTransactionAction } from '@supertool/features/src/transaction-delete/api/create-delete-transaction-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const deleteTransaction = async (input: DeleteTransactionInput): Promise<ActionState> =>
  createDeleteTransactionAction(await createServerPorts())(input);

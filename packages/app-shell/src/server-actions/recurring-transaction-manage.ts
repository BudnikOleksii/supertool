'use server';

import { createDeleteRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-delete-recurring-transaction-action';
import { createPauseRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-pause-recurring-transaction-action';
import { createResumeRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-resume-recurring-transaction-action';
import type { ManageRecurringTransactionInput } from '@supertool/features/src/recurring-transaction-manage/model/manage-recurring-transaction-input';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const pauseRecurringTransaction = async (
  input: ManageRecurringTransactionInput,
): Promise<ActionState> => createPauseRecurringTransactionAction(await createServerPorts())(input);

export const resumeRecurringTransaction = async (
  input: ManageRecurringTransactionInput,
): Promise<ActionState> => createResumeRecurringTransactionAction(await createServerPorts())(input);

export const deleteRecurringTransaction = async (
  input: ManageRecurringTransactionInput,
): Promise<ActionState> => createDeleteRecurringTransactionAction(await createServerPorts())(input);

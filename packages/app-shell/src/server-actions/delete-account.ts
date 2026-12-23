'use server';

import type { DeleteAccountInput } from '@supertool/features/src/delete-account/api/create-delete-account-action';
import { createDeleteAccountAction } from '@supertool/features/src/delete-account/api/create-delete-account-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const deleteAccount = async (input: DeleteAccountInput): Promise<ActionState> =>
  createDeleteAccountAction(await createServerPorts())(input);

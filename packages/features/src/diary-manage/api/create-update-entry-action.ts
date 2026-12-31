import 'server-only';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { EntryChange } from '../model/build-entry-body';
import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { ShownDay } from '../model/shown-day';

import { buildEntryChangeBody } from '../model/build-entry-body';
import { changeDiary } from './change-diary/change-diary';

export interface UpdateEntryInput {
  id: string;
  change: EntryChange;
  shownDay: ShownDay;
}

export const createUpdateEntryAction =
  ({ backendApi: { foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, change, shownDay }: UpdateEntryInput): Promise<ChangeDiaryResult> => {
    const body = buildEntryChangeBody(change);

    if (body === null) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    return changeDiary({
      foodDiaryApi: foodDiary,
      shownDay,
      request: async () => foodDiary.updateEntry(id, body),
    });
  };

export type UpdateEntryAction = ReturnType<typeof createUpdateEntryAction>;

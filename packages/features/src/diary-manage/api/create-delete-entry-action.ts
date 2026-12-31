import 'server-only';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { ShownDay } from '../model/shown-day';

import { changeDiary } from './change-diary/change-diary';

export interface DeleteEntryInput {
  id: string;
  shownDay: ShownDay;
}

export const createDeleteEntryAction =
  ({ backendApi: { foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, shownDay }: DeleteEntryInput): Promise<ChangeDiaryResult> =>
    changeDiary({
      foodDiaryApi: foodDiary,
      shownDay,
      request: async () => foodDiary.removeEntry(id),
    });

export type DeleteEntryAction = ReturnType<typeof createDeleteEntryAction>;

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteEntry, recordFood, updateEntry } from './diary-manage';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const SHOWN_DAY = { date: '2026-12-31', isInAddress: true };
const VALUES = { calories: '80', name: 'Apple' };
const BODY = { calories: 80, name: 'Apple' };
const REFUSAL = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

const createEntryRequest = vi.fn<FoodDiaryApi['createEntry']>();
const updateEntryRequest = vi.fn<FoodDiaryApi['updateEntry']>();
const removeEntryRequest = vi.fn<FoodDiaryApi['removeEntry']>();

beforeEach(() => {
  createEntryRequest.mockRejectedValue(REFUSAL);
  updateEntryRequest.mockRejectedValue(REFUSAL);
  removeEntryRequest.mockRejectedValue(REFUSAL);
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({
      backendApi: {
        foodDiary: {
          createEntry: createEntryRequest,
          updateEntry: updateEntryRequest,
          removeEntry: removeEntryRequest,
        },
      },
    }),
  );
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the actions of the diary', () => {
  it('run with the ports of the request', async () => {
    const resultList = await Promise.all([
      recordFood({ values: VALUES, shownDay: SHOWN_DAY }),
      updateEntry({
        id: 'entry-1',
        change: { measure: null, values: VALUES },
        shownDay: SHOWN_DAY,
      }),
      deleteEntry({ id: 'entry-1', shownDay: SHOWN_DAY }),
    ]);

    expect(resultList).toEqual(
      resultList.map(() => expect.objectContaining({ code: 'NOT_FOUND' })),
    );
    expect(createEntryRequest).toHaveBeenCalledExactlyOnceWith({ date: SHOWN_DAY.date, ...BODY });
    expect(updateEntryRequest).toHaveBeenCalledExactlyOnceWith('entry-1', BODY);
    expect(removeEntryRequest).toHaveBeenCalledExactlyOnceWith('entry-1');
  });
});

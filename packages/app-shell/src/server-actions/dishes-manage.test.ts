import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createDish, deleteDish, updateDish } from './dishes-manage';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const PLACE = { search: undefined, page: 1 };
const VALUES = { name: 'Borscht', measure: 'portion', calories: '250' } as const;
const BODY = { name: 'Borscht', measure: 'portion', calories: 250 };
const REFUSAL = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

const create = vi.fn<DishesApi['create']>();
const update = vi.fn<DishesApi['update']>();
const remove = vi.fn<DishesApi['remove']>();

beforeEach(() => {
  create.mockRejectedValue(REFUSAL);
  update.mockRejectedValue(REFUSAL);
  remove.mockRejectedValue(REFUSAL);
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({ backendApi: { dishes: { create, update, remove } } }),
  );
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the actions of the dishes', () => {
  it('run with the ports of the request', async () => {
    const resultList = await Promise.all([
      createDish({ values: VALUES, place: PLACE, locale: 'en' }),
      updateDish({ id: 'dish-1', isNameOnly: false, values: VALUES, place: PLACE, locale: 'en' }),
      deleteDish({ id: 'dish-1', place: PLACE, locale: 'en' }),
    ]);

    expect(resultList).toEqual(
      resultList.map(() => expect.objectContaining({ code: 'NOT_FOUND' })),
    );
    expect(create).toHaveBeenCalledExactlyOnceWith(BODY);
    expect(update).toHaveBeenCalledExactlyOnceWith('dish-1', BODY);
    expect(remove).toHaveBeenCalledExactlyOnceWith('dish-1');
  });
});

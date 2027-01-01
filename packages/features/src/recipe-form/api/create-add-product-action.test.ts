import { afterEach, expect, it, vi } from 'vitest';

import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { buildDish } from '@supertool/port-fakes/src/build-dish';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createAddProductAction } from './create-add-product-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

const create = vi.fn<DishesApi['create']>();
const addProduct = createAddProductAction(
  createFakeServerPorts({ backendApi: { dishes: { create } } }),
);

afterEach(() => {
  vi.resetAllMocks();
});

it('stores the product in the list of dishes and answers with it', async () => {
  const dish = buildDish();
  create.mockResolvedValue(dish);

  expect(await addProduct({ name: ' Beetroot ', measure: 'hundredGrams', calories: '50' })).toEqual(
    { status: 'success', dish },
  );
  expect(create).toHaveBeenCalledExactlyOnceWith({
    name: 'Beetroot',
    measure: 'hundredGrams',
    calories: 50,
  });
  expect(revalidatePath.mock.calls).toEqual([['/dishes'], ['/diary']]);
});

it('refuses wrong values without a request', async () => {
  expect(await addProduct({ name: '', measure: 'portion', calories: '1.5' })).toEqual({
    status: 'error',
    code: 'VALIDATION_ERROR',
  });
  expect(create).not.toHaveBeenCalled();
});

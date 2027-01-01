import { expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi, RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { addProduct, saveRecipe } from './recipe-form';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

it('saves a recipe with the ports of the request', async () => {
  const create = vi
    .fn<RecipesApi['create']>()
    .mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({ backendApi: { recipes: { create } } }),
  );

  expect(
    await saveRecipe({
      id: null,
      dishId: null,
      values: {
        name: 'Borscht',
        ingredientList: [],
        stepList: [{ text: 'Boil' }],
        yield: { quantity: '', unit: 'portions' },
      },
      locale: 'en',
    }),
  ).toMatchObject({ code: 'NOT_FOUND' });
  expect(create).toHaveBeenCalledExactlyOnceWith({
    name: 'Borscht',
    ingredientList: [],
    stepList: ['Boil'],
    yield: null,
  });
});

it('adds a product with the ports of the request', async () => {
  const create = vi
    .fn<DishesApi['create']>()
    .mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({ backendApi: { dishes: { create } } }),
  );

  expect(await addProduct({ name: 'Milk', measure: 'hundredGrams', calories: '60' })).toMatchObject(
    { code: 'UNAUTHORIZED' },
  );
  expect(create).toHaveBeenCalledOnce();
});

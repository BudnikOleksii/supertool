import { expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteRecipe } from './recipe-delete';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

it('deletes a recipe with the ports of the request', async () => {
  const remove = vi
    .fn<RecipesApi['remove']>()
    .mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({ backendApi: { recipes: { remove } } }),
  );

  expect(await deleteRecipe({ id: 'recipe-1', locale: 'en' })).toMatchObject({
    code: 'UNAUTHORIZED',
  });
  expect(remove).toHaveBeenCalledExactlyOnceWith('recipe-1');
});

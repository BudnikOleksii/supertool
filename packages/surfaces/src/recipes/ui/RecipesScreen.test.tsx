import type { ReactElement } from 'react';

import { act, render, screen } from '@testing-library/react';
import { startTransition } from 'react';
import { expect, it, vi } from 'vitest';

import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { RecipesScreen } from './RecipesScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

const FIRST_PAGE = 1;
const SECOND_PAGE = 2;

const findAll = vi.fn<RecipesApi['findAll']>();
const { recipes: API } = createFakeBackendApi({ recipes: { findAll } });

const prepareScreen = (page: number): ReactElement => (
  <RecipesScreen recipesApi={API} place={{ page }} locale="en" />
);

it('shows the recipes and the way to a new one, and a placeholder while a page loads', async () => {
  findAll.mockResolvedValue({
    data: [{ id: 'recipe-1', name: 'Borscht' }],
    meta: { page: 1, limit: 50, total: 1 },
  });
  const { rerender } = await act(async () =>
    render(prepareScreen(FIRST_PAGE), { wrapper: TestMessages }),
  );

  screen.getByRole('heading', { level: 1, name: 'Recipes' });
  screen.getByRole('link', { name: 'Borscht' });
  expect(screen.getByRole('link', { name: 'New recipe' }).getAttribute('href')).toBe(
    '/recipes/new',
  );

  findAll.mockReturnValue(new Promise(() => {}));
  await act(async () => {
    startTransition(() => {
      rerender(prepareScreen(SECOND_PAGE));
    });
  });

  expect(screen.queryByRole('link', { name: 'Borscht' })).toBeNull();
  screen.getByRole('heading', { level: 1 });
});

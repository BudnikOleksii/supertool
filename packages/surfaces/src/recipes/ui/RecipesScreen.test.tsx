import type { ReactElement } from 'react';

import { act, render, screen } from '@testing-library/react';
import { startTransition } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import type { RecipeListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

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
const DELETED_TEXT = 'The recipe was deleted.';

const findAll = vi.fn<RecipesApi['findAll']>();
const { recipes: API } = createFakeBackendApi({ recipes: { findAll } });

const prepareScreen = (page: number, search = 'bor'): ReactElement => (
  <RecipesScreen
    recipesApi={API}
    place={{ search, page }}
    locale="en"
    isDeleted={page === FIRST_PAGE}
  />
);

beforeEach(() => {
  findAll.mockResolvedValue({
    data: [{ id: 'recipe-1', name: 'Borscht', calories: null, measure: null }],
    meta: { page: 1, limit: 50, total: 1 },
  });
});

const renderScreen = async () =>
  act(async () => render(prepareScreen(FIRST_PAGE), { wrapper: TestMessages }));

it('shows the search of the address, the recipes and the way to a new one', async () => {
  await renderScreen();

  screen.getByRole('heading', { level: 1, name: 'Recipes' });
  screen.getByRole('link', { name: 'Borscht' });
  expect(screen.getByLabelText<HTMLInputElement>('Search recipes by name').value).toBe('bor');
  expect(screen.getByRole('link', { name: 'New recipe' }).getAttribute('href')).toBe(
    '/recipes/new',
  );
});

it('says that a recipe was deleted only after that, and shows a placeholder while a page loads', async () => {
  const { rerender } = await renderScreen();
  screen.getByText(DELETED_TEXT);
  findAll.mockReturnValue(prepareDeferred<RecipeListResponseDto>().promise);

  await act(async () => {
    startTransition(() => {
      rerender(prepareScreen(SECOND_PAGE));
    });
  });

  expect(screen.queryByText(DELETED_TEXT)).toBeNull();
  expect(screen.queryByRole('link', { name: 'Borscht' })).toBeNull();
});

it('shows a placeholder instead of the old rows while another search loads', async () => {
  const { rerender } = await renderScreen();
  findAll.mockReturnValue(prepareDeferred<RecipeListResponseDto>().promise);

  await act(async () => {
    startTransition(() => {
      rerender(prepareScreen(FIRST_PAGE, 'pie'));
    });
  });

  expect(screen.queryByRole('link', { name: 'Borscht' })).toBeNull();
});

import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { RecipeListPlace } from '../model/parse-recipes-search-params';

import { RecipeList } from './RecipeList';
import { TestMessages } from './test-support/TestMessages';

const { redirect, replace } = vi.hoisted(() => ({ redirect: vi.fn(), replace: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect,
  useRouter: () => ({ replace }),
}));

const REDIRECT_SIGNAL = new Error('redirect');
const PAGE_SIZE = 50;
const RECIPES_OF_TWO_PAGES = 60;
const FIRST_PAGE = 1;
const PAGE_AFTER_LAST = 9;
const EMPTY_TITLE = 'No recipes yet';

const findAll = vi.fn<RecipesApi['findAll']>();
const { recipes: API } = createFakeBackendApi({ recipes: { findAll } });
const renderRecipeList = RecipeList;

const FIRST_PLACE: RecipeListPlace = { search: undefined, page: FIRST_PAGE };

const prepareList = async (place = FIRST_PLACE): Promise<ReactNode> =>
  renderRecipeList({ recipesApi: API, place, locale: 'en' });

const renderList = async (place = FIRST_PLACE): Promise<void> => {
  render(await prepareList(place), { wrapper: TestMessages });
};

const answerWithNames = (nameList: string[], total = nameList.length): void => {
  findAll.mockResolvedValue({
    data: nameList.map((name) => ({ id: `id-${name}`, name, calories: null, measure: null })),
    meta: { page: 1, limit: PAGE_SIZE, total },
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecipeList', () => {
  it('shows the calories that are known', async () => {
    findAll.mockResolvedValue({
      data: [
        { id: 'borscht', name: 'Borscht', calories: 50, measure: 'hundredGrams' },
        { id: 'salad', name: 'Salad', calories: null, measure: null },
      ],
      meta: { page: 1, limit: PAGE_SIZE, total: 2 },
    });
    await renderList();

    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Borscht50 kcal per 100 g',
      'Salad',
    ]);
  });

  it('leads from the names, in the order of the API, to the recipes and to the next page', async () => {
    answerWithNames(['Borscht', 'Apple pie'], RECIPES_OF_TWO_PAGES);

    await renderList({ search: 'p', page: FIRST_PAGE });

    expect(findAll).toHaveBeenCalledExactlyOnceWith({ search: 'p', page: 1, limit: PAGE_SIZE });
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Borscht', '/recipes/id-Borscht'],
      ['Apple pie', '/recipes/id-Apple pie'],
    ]);
    screen.getByText('Page 1 of 2');
    screen.getByRole('button', { name: 'Next page' }).click();
    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/recipes', query: { search: 'p', page: '2' } },
      { scroll: false },
    );
  });

  it('offers to write the first recipe when there is none', async () => {
    answerWithNames([]);

    await renderList();

    screen.getByRole('heading', { level: 2, name: EMPTY_TITLE });
    expect(screen.getByRole('link', { name: 'Write the first recipe' }).getAttribute('href')).toBe(
      '/recipes/new',
    );
  });

  it('says that the search finds nothing, and offers no first recipe', async () => {
    answerWithNames([]);

    await renderList({ search: 'zzz', page: FIRST_PAGE });

    screen.getByRole('heading', { level: 2, name: 'No recipes found' });
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows an error, and no empty list, when the recipes cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    await renderList();

    screen.getByRole('heading', { level: 2, name: 'The recipes could not be loaded' });
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
  });

  it('sends a visitor without a session to the sign-in', async () => {
    findAll.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));
    redirect.mockImplementation(() => {
      throw REDIRECT_SIGNAL;
    });

    await expect(prepareList()).rejects.toBe(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });

  it('opens the last page instead of one after it', async () => {
    answerWithNames([], RECIPES_OF_TWO_PAGES);

    await prepareList({ search: 'p', page: PAGE_AFTER_LAST });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/recipes', query: { search: 'p', page: '2' } },
      locale: 'en',
    });
  });
});

import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { DishListPlace } from '../model/parse-dishes-search-params';

import { DishFormProvider } from './DishFormProvider';
import { DishList } from './DishList';
import { buildDish } from './test-support/build-dish';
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
const DISHES_OF_TWO_PAGES = 60;
const FIRST_PLACE: DishListPlace = { search: undefined, page: 1 };
const EMPTY_TITLE = 'No dishes yet';

const findAll = vi.fn<DishesApi['findAll']>();
const { dishes: API } = createFakeBackendApi({ dishes: { findAll } });
const renderDishList = DishList;

const prepareList = async (place: DishListPlace): Promise<ReactNode> =>
  renderDishList({ dishesApi: API, place, locale: 'en', deleteAction: vi.fn() });

const renderList = async (place = FIRST_PLACE): Promise<void> => {
  render(
    <DishFormProvider createAction={vi.fn()} updateAction={vi.fn()} place={place}>
      {await prepareList(place)}
    </DishFormProvider>,
    { wrapper: TestMessages },
  );
};

const answerWithNames = (nameList: string[], total = nameList.length): void => {
  findAll.mockResolvedValue({
    data: nameList.map((name) => buildDish({ id: name, name })),
    meta: { page: 1, limit: PAGE_SIZE, total },
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('DishList', () => {
  it('shows one page of the search in the order of the API, and leads to the other one', async () => {
    answerWithNames(['Borscht', 'Apple'], DISHES_OF_TWO_PAGES);

    await renderList({ search: 'a', page: 1 });

    expect(findAll).toHaveBeenCalledExactlyOnceWith({ search: 'a', page: 1, limit: PAGE_SIZE });
    expect(screen.getAllByText(/^(?:Apple|Borscht)$/u).map((name) => name.textContent)).toEqual([
      'Borscht',
      'Apple',
    ]);
    screen.getByText('Page 1 of 2');
    screen.getByRole('button', { name: 'Next page' }).click();
    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/dishes', query: { search: 'a', page: '2' } },
      { scroll: false },
    );
  });

  it('offers the first dish when there is none', async () => {
    answerWithNames([]);

    await renderList();

    screen.getByRole('heading', { level: 2, name: EMPTY_TITLE });
    screen.getByRole('button', { name: 'Add the first dish' });
  });

  it('says that the search finds nothing', async () => {
    answerWithNames([]);

    await renderList({ search: 'zzz', page: 1 });

    screen.getByRole('heading', { level: 2, name: 'No dishes found' });
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows an error, and no empty list, when the dishes cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    await renderList();

    screen.getByRole('heading', { level: 2, name: 'The dishes could not be loaded' });
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
  });

  it('sends a visitor without a session to the sign-in', async () => {
    findAll.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));

    redirect.mockImplementation(() => {
      throw REDIRECT_SIGNAL;
    });

    await expect(prepareList(FIRST_PLACE)).rejects.toBe(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });

  it('opens the last page instead of one after it', async () => {
    answerWithNames([], DISHES_OF_TWO_PAGES);

    await prepareList({ search: 'a', page: 9 });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/dishes', query: { search: 'a', page: '2' } },
      locale: 'en',
    });
  });
});

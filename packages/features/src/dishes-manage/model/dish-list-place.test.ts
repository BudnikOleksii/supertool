import { describe, expect, it } from 'vitest';

import { buildDishListQuery } from './build-dish-list-query';
import { parseDishesSearchParams } from './parse-dishes-search-params';

const MAX_SEARCH_LENGTH = 200;
const TOO_LONG_SEARCH = `${'x'.repeat(MAX_SEARCH_LENGTH)}x`;

describe('the place in the list of dishes', () => {
  it.each([
    [{}, { search: undefined, page: 1 }],
    [
      { search: '  борщ ', page: '3' },
      { search: 'борщ', page: 3 },
    ],
    [
      { search: '   ', page: '0' },
      { search: undefined, page: 1 },
    ],
    [
      { search: ['first', 'second'], page: 'x' },
      { search: 'first', page: 1 },
    ],
  ])('reads %o from the address', (searchParams, place) => {
    expect(parseDishesSearchParams(searchParams)).toEqual(place);
  });

  it('cuts a search that the API would refuse', () => {
    const { search } = parseDishesSearchParams({ search: TOO_LONG_SEARCH });

    expect(search).toHaveLength(MAX_SEARCH_LENGTH);
  });

  it.each([
    [{ search: undefined, page: 1 }, {}],
    [{ search: 'борщ', page: 1 }, { search: 'борщ' }],
    [
      { search: 'борщ', page: 2 },
      { search: 'борщ', page: '2' },
    ],
  ])('writes %o into the address', (place, query) => {
    expect(buildDishListQuery(place)).toEqual(query);
  });
});

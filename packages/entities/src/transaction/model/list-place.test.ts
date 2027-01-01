import { describe, expect, it } from 'vitest';

import { buildListPlaceQuery, parseListPlace } from './list-place';

const MAX_SEARCH_LENGTH = 200;
const TOO_LONG_SEARCH = `${'x'.repeat(MAX_SEARCH_LENGTH)}x`;

describe('the place in a list', () => {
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
    expect(parseListPlace(searchParams, MAX_SEARCH_LENGTH)).toEqual(place);
  });

  it('cuts a search that the API would refuse', () => {
    const { search } = parseListPlace({ search: TOO_LONG_SEARCH }, MAX_SEARCH_LENGTH);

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
    expect(buildListPlaceQuery(place)).toEqual(query);
  });
});

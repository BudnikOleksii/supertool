import { describe, expect, it } from 'vitest';

import { buildRecipeListQuery, parseRecipesSearchParams } from './recipe-list-place';

const FIRST_PAGE = 1;
const SECOND_PAGE = 2;

describe('the place in the list of recipes', () => {
  it.each([
    { searchParams: {}, page: FIRST_PAGE },
    { searchParams: { page: '2' }, page: SECOND_PAGE },
    { searchParams: { page: '0' }, page: FIRST_PAGE },
    { searchParams: { page: ['2', '5'] }, page: SECOND_PAGE },
    { searchParams: { page: 'x' }, page: FIRST_PAGE },
  ])('reads page $page from $searchParams', ({ searchParams, page }) => {
    expect(parseRecipesSearchParams(searchParams)).toEqual({ page });
  });

  it('leaves the first page out of the address', () => {
    expect(buildRecipeListQuery({ page: FIRST_PAGE })).toEqual({});
    expect(buildRecipeListQuery({ page: SECOND_PAGE })).toEqual({ page: '2' });
  });
});

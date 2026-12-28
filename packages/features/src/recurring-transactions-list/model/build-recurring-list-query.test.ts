import { describe, expect, it } from 'vitest';

import { buildRecurringListQuery } from './build-recurring-list-query';

const SECOND_PAGE = 2;

describe('buildRecurringListQuery', () => {
  it('holds the status and the page', () => {
    expect(buildRecurringListQuery({ status: 'paused', page: SECOND_PAGE })).toStrictEqual({
      status: 'paused',
      page: '2',
    });
  });

  it('leaves out the first page and a status that is not chosen', () => {
    expect(buildRecurringListQuery({ status: undefined, page: 1 })).toStrictEqual({});
  });
});

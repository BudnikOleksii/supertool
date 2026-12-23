import { describe, expect, it } from 'vitest';

import { buildDashboardQuery } from './build-dashboard-query';

describe('buildDashboardQuery', () => {
  it('sets, replaces and removes parameters, and keeps the others', () => {
    const query = buildDashboardQuery('dateFrom=2025-02-01&type=income&view=wide', {
      dateFrom: undefined,
      dateTo: '2025-02-28',
    });

    expect(query).toEqual({ dateTo: '2025-02-28', type: 'income', view: 'wide' });
  });

  it('drops the page', () => {
    expect(buildDashboardQuery('page=3', { type: 'expense' })).toEqual({ type: 'expense' });
  });
});

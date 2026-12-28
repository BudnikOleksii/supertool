import { describe, expect, it } from 'vitest';

import { checkHasActiveChild, getActiveHref } from './active-route';

const TRANSACTIONS_ITEM = {
  href: '/transactions',
  children: [
    { href: '/transactions' },
    { href: '/transactions/by-category' },
    { href: '/transactions/recurring' },
    { href: '/transactions/planned', disabled: true },
  ],
};

const ITEM_LIST = [{ href: '/dashboard' }, TRANSACTIONS_ITEM, { href: '/categories' }];

describe('getActiveHref', () => {
  it.each([
    { pathname: '/dashboard', expected: '/dashboard' },
    { pathname: '/categories/new', expected: '/categories' },
    { pathname: '/transactions', expected: '/transactions' },
    { pathname: '/transactions/42/edit', expected: '/transactions' },
    { pathname: '/transactions/by-category', expected: '/transactions/by-category' },
    { pathname: '/transactions/by-category/7', expected: '/transactions/by-category' },
    { pathname: '/transactions/recurring', expected: '/transactions/recurring' },
  ])('finds $expected for $pathname', ({ pathname, expected }) => {
    expect(getActiveHref(pathname, ITEM_LIST)).toBe(expected);
  });

  it('finds nothing for a page that belongs to no item', () => {
    expect(getActiveHref('/', ITEM_LIST)).toBeUndefined();
    expect(getActiveHref('/categories-archive', ITEM_LIST)).toBeUndefined();
  });

  it('never picks a disabled item', () => {
    expect(getActiveHref('/transactions/planned', ITEM_LIST)).toBe('/transactions');
  });

  it('matches the home page only on the home page', () => {
    const homeItemList = [{ href: '/' }];

    expect(getActiveHref('/', homeItemList)).toBe('/');
    expect(getActiveHref('/dashboard', homeItemList)).toBeUndefined();
  });
});

describe('checkHasActiveChild', () => {
  it('is true only for the parent of the active item', () => {
    expect(checkHasActiveChild(TRANSACTIONS_ITEM, '/transactions/by-category')).toBe(true);
    expect(checkHasActiveChild(TRANSACTIONS_ITEM, '/categories')).toBe(false);
    expect(checkHasActiveChild(TRANSACTIONS_ITEM, undefined)).toBe(false);
    expect(checkHasActiveChild({ href: '/dashboard' }, '/dashboard')).toBe(false);
  });
});

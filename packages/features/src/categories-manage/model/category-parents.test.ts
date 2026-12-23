import { describe, expect, it } from 'vitest';

import type { CategoryNode } from './category-parents';

import {
  checkHasChildren,
  getChildrenTargetList,
  getParentCandidateList,
} from './category-parents';

const FOOD: CategoryNode = { id: 'food', type: 'expense', parentId: null };
const CAFE: CategoryNode = { id: 'cafe', type: 'expense', parentId: 'food' };
const HOME: CategoryNode = { id: 'home', type: 'expense', parentId: null };
const RENT: CategoryNode = { id: 'rent', type: 'expense', parentId: 'home' };
const GARAGE: CategoryNode = { id: 'garage', type: 'expense', parentId: 'rent' };
const PETS: CategoryNode = { id: 'pets', type: 'expense', parentId: null };
const SALARY: CategoryNode = { id: 'salary', type: 'income', parentId: null };

const CATEGORY_LIST = [FOOD, CAFE, HOME, RENT, GARAGE, PETS, SALARY];

const getParentIdList = (category: CategoryNode | null): string[] =>
  getParentCandidateList({ categoryList: CATEGORY_LIST, category, type: 'expense' }).map(
    ({ id }) => id,
  );

const getTargetIdList = (category: CategoryNode): string[] =>
  getChildrenTargetList(category, CATEGORY_LIST).map(({ id }) => id);

describe('getParentCandidateList', () => {
  it('offers the top-level categories of the type to a new category', () => {
    expect(getParentIdList(null)).toEqual(['food', 'home', 'pets']);
    expect(
      getParentCandidateList({ categoryList: CATEGORY_LIST, category: null, type: 'income' }),
    ).toEqual([SALARY]);
  });

  it('does not offer a category to itself', () => {
    expect(getParentIdList(PETS)).toEqual(['food', 'home']);
  });

  it('offers no parent to a category that has subcategories', () => {
    expect(getParentIdList(FOOD)).toEqual([]);
  });

  it('keeps the stored parent of an existing third level', () => {
    expect(getParentIdList(GARAGE)).toEqual(['food', 'home', 'rent', 'pets']);
    expect(getParentIdList(RENT)).toEqual(['home']);
  });
});

describe('getChildrenTargetList', () => {
  it('offers the other top-level categories of the type', () => {
    expect(getTargetIdList(FOOD)).toEqual(['home', 'pets']);
    expect(getTargetIdList(RENT)).toEqual(['food', 'home', 'pets']);
  });

  it('offers no category when a subcategory has subcategories', () => {
    expect(getTargetIdList(HOME)).toEqual([]);
  });
});

describe('checkHasChildren', () => {
  it('knows whether a category is a parent', () => {
    expect(checkHasChildren(FOOD, CATEGORY_LIST)).toBe(true);
    expect(checkHasChildren(PETS, CATEGORY_LIST)).toBe(false);
  });
});

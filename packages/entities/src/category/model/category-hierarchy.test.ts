import { describe, expect, it } from 'vitest';

import type { HierarchyNode } from './category-hierarchy';

import { buildCategoryHierarchy, getDescendantIdSet } from './category-hierarchy';

const FOOD: HierarchyNode = { id: 'food', parentId: null };
const GROCERIES: HierarchyNode = { id: 'groceries', parentId: 'food' };
const BAKERY: HierarchyNode = { id: 'bakery', parentId: 'groceries' };
const CAFE: HierarchyNode = { id: 'cafe', parentId: 'food' };
const SALARY: HierarchyNode = { id: 'salary', parentId: null };

const NODE_LIST = [GROCERIES, FOOD, BAKERY, SALARY, CAFE];

describe('buildCategoryHierarchy', () => {
  it('keeps the order of the list in the top level and in every group of children', () => {
    const { topLevelList, childrenByParentId } = buildCategoryHierarchy(NODE_LIST);

    expect(topLevelList).toEqual([FOOD, SALARY]);
    expect(childrenByParentId.get('food')).toEqual([GROCERIES, CAFE]);
    expect(childrenByParentId.has('salary')).toBe(false);
  });
});

describe('getDescendantIdSet', () => {
  it('collects the descendants of every level without the category itself', () => {
    expect(getDescendantIdSet(NODE_LIST, 'food')).toEqual(new Set(['groceries', 'cafe', 'bakery']));
    expect(getDescendantIdSet(NODE_LIST, 'salary')).toEqual(new Set());
  });

  it('ends when the parents form a cycle', () => {
    const cycleList: HierarchyNode[] = [
      { id: 'first', parentId: 'second' },
      { id: 'second', parentId: 'first' },
    ];

    expect(getDescendantIdSet(cycleList, 'first')).toEqual(new Set(['second', 'first']));
  });
});

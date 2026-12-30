import { describe, expect, it } from 'vitest';

import type { HierarchyNode } from './category-hierarchy';

import { buildCategoryHierarchy } from './category-hierarchy';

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

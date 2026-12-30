import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface HierarchyNode {
  id: string;
  parentId: string | null;
}

export interface CategoryHierarchy<T extends HierarchyNode = CategoryResponseDto> {
  topLevelList: T[];
  childrenByParentId: Map<string, T[]>;
}

const buildChildrenByParentId = <T extends HierarchyNode>(categoryList: T[]): Map<string, T[]> => {
  const childrenByParentId = new Map<string, T[]>();

  for (const category of categoryList) {
    if (category.parentId !== null) {
      const siblingList = childrenByParentId.get(category.parentId) ?? [];
      siblingList.push(category);
      childrenByParentId.set(category.parentId, siblingList);
    }
  }

  return childrenByParentId;
};

export const buildCategoryHierarchy = <T extends HierarchyNode>(
  categoryList: T[],
): CategoryHierarchy<T> => ({
  topLevelList: categoryList.filter((category) => category.parentId === null),
  childrenByParentId: buildChildrenByParentId(categoryList),
});

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

export type CategoryNode = Pick<CategoryResponseDto, 'id' | 'type' | 'parentId'>;

interface ParentCandidateParams<T extends CategoryNode> {
  categoryList: T[];
  category: CategoryNode | null;
  type: CategoryNode['type'];
}

const checkIsTopLevel = (category: CategoryNode): boolean => category.parentId === null;

export const checkHasChildren = (category: CategoryNode, categoryList: CategoryNode[]): boolean =>
  categoryList.some((candidate) => candidate.parentId === category.id);

export const getParentCandidateList = <T extends CategoryNode>({
  categoryList,
  category,
  type,
}: ParentCandidateParams<T>): T[] => {
  const canMoveUnderParent = category === null || !checkHasChildren(category, categoryList);

  return categoryList.filter(
    (candidate) =>
      candidate.type === type &&
      (candidate.id === category?.parentId ||
        (canMoveUnderParent && checkIsTopLevel(candidate) && candidate.id !== category?.id)),
  );
};

export const getChildrenTargetList = <T extends CategoryNode>(
  category: CategoryNode,
  categoryList: T[],
): T[] => {
  const hasGrandchildren = categoryList.some(
    (candidate) => candidate.parentId === category.id && checkHasChildren(candidate, categoryList),
  );

  if (hasGrandchildren) {
    return [];
  }

  return categoryList.filter(
    (candidate) =>
      candidate.type === category.type &&
      candidate.id !== category.id &&
      checkIsTopLevel(candidate),
  );
};

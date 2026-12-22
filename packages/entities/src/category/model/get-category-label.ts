import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';

type CategoryNames = Pick<TransactionResponseDto, 'categoryName' | 'categoryParentName'>;

export const getCategoryLabel = ({ categoryName, categoryParentName }: CategoryNames): string => {
  if (categoryParentName === null || categoryParentName.trim() === '') {
    return categoryName;
  }

  return `${categoryParentName} / ${categoryName}`;
};

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';

export const getStaleCategoryId = (
  categoryList: CategoryResponseDto[],
  { type, categoryId }: Pick<TransactionViewParams, 'type' | 'categoryId'>,
): string | undefined => {
  const isListed = categoryList.some(
    (category) => category.id === categoryId && (type === undefined || category.type === type),
  );

  return isListed ? undefined : categoryId;
};

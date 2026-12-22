import type { FC } from 'react';

import { fetchCategoryList } from '../../../../../actions/fetch-category-list';
import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { CategoryTree } from '../category-tree/CategoryTree';

interface Props {
  failureMessage: string;
}

export const CategoryListServer: FC<Props> = async ({ failureMessage }) => {
  const result = await fetchCategoryList();

  if (result.status === 'error') {
    return <ReadFailureAlert message={failureMessage} />;
  }

  return <CategoryTree categoryList={result.categoryList} />;
};

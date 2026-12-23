import type { FC } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';

import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { CategoryTree } from '../category-tree/CategoryTree';

interface Props {
  locale: string;
  failureMessage: string;
}

export const CategoryListServer: FC<Props> = async ({ locale, failureMessage }) => {
  const { backendApi } = await getServerPorts();
  const result = await fetchCategoryList(backendApi.categories, locale);

  if (result.status === 'error') {
    return <ReadFailureAlert message={failureMessage} />;
  }

  return <CategoryTree categoryList={result.categoryList} />;
};

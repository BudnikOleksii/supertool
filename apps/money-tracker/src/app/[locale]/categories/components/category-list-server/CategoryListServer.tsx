import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

import { fetchCategoryList } from '../../../../../actions/fetch-category-list';
import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { CategoryTree } from '../category-tree/CategoryTree';

export const CategoryListServer: FC = async () => {
  const [translate, result] = await Promise.all([
    getTranslations(I18N_NAMESPACE.categoriesPage),
    fetchCategoryList(),
  ]);

  if (result.status === 'error') {
    return <ReadFailureAlert message={translate('errors.UNKNOWN')} />;
  }

  return <CategoryTree categoryList={result.categoryList} />;
};

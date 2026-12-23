import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

import type { DeleteCategoryAction } from '../api/create-delete-category-action';

import { CategoryTree } from './category-list/CategoryTree';

interface Props {
  categoriesApi: CategoriesApi;
  deleteAction: DeleteCategoryAction;
  locale: string;
}

export const CategoryList: FC<Props> = async ({ categoriesApi, deleteAction, locale }) => {
  const [translate, result] = await Promise.all([
    getTranslations(I18N_NAMESPACE.categoriesManage),
    fetchCategoryList(categoriesApi, locale),
  ]);

  if (result.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertDescription>{translate('readError')}</AlertDescription>
      </Alert>
    );
  }

  return <CategoryTree categoryList={result.categoryList} deleteAction={deleteAction} />;
};

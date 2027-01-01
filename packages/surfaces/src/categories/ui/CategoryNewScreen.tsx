import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { CreateCategoryAction } from '@supertool/features/src/categories-manage/api/create-create-category-action';
import { CategoryForm } from '@supertool/features/src/categories-manage/ui/CategoryForm';

import { CategoryFormLayout } from './category-form-layout/CategoryFormLayout';
import { CategoryReadFailure } from './category-form-layout/CategoryReadFailure';

interface Props {
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
  createCategoryAction: CreateCategoryAction;
}

export const CategoryNewScreen: FC<Props> = ({
  categoryListResult,
  defaultCurrency,
  createCategoryAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.categoriesSurface}.new`);

  return (
    <CategoryFormLayout title={translate('title')}>
      {categoryListResult.status === 'success' ? (
        <CategoryForm
          createAction={createCategoryAction}
          categoryList={categoryListResult.categoryList}
          defaultCurrency={defaultCurrency}
        />
      ) : (
        <CategoryReadFailure />
      )}
    </CategoryFormLayout>
  );
};

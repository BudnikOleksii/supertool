import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { UpdateCategoryAction } from '@supertool/features/src/categories-manage/api/create-update-category-action';
import { CategoryForm } from '@supertool/features/src/categories-manage/ui/CategoryForm';

import { CategoryFormLayout } from './category-form-layout/CategoryFormLayout';
import { CategoryReadFailure } from './category-form-layout/CategoryReadFailure';

interface Props {
  category: CategoryResponseDto | undefined;
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
  updateCategoryAction: UpdateCategoryAction;
}

export const CategoryEditScreen: FC<Props> = ({
  category,
  categoryListResult,
  defaultCurrency,
  updateCategoryAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.categoriesSurface}.edit`);

  return (
    <CategoryFormLayout title={translate('title')}>
      {categoryListResult.status === 'success' && category ? (
        <CategoryForm
          updateAction={updateCategoryAction}
          category={category}
          categoryList={categoryListResult.categoryList}
          defaultCurrency={defaultCurrency}
        />
      ) : (
        <CategoryReadFailure />
      )}
    </CategoryFormLayout>
  );
};

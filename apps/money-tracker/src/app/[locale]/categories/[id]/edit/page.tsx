import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadCategoryEditPage } from '@supertool/app-shell/src/page-loaders/load-category-edit-page';
import { updateCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { CategoryEditScreen } from '@supertool/surfaces/src/categories/ui/CategoryEditScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.categoriesSurface}.edit.title`,
);

const EditCategoryPage: FC<Props> = async (props) => {
  const { locale, id } = await props.params;

  setRequestLocale(locale);

  const { category, categoryListResult, defaultCurrency } = await loadCategoryEditPage({
    locale,
    id,
  });

  return (
    <CategoryEditScreen
      category={category}
      categoryListResult={categoryListResult}
      defaultCurrency={defaultCurrency}
      updateCategoryAction={updateCategory}
    />
  );
};

export default EditCategoryPage;

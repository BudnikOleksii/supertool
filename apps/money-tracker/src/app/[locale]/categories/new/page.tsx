import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadCategoryNewPage } from '@supertool/app-shell/src/page-loaders/load-category-new-page';
import { createCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { CategoryNewScreen } from '@supertool/surfaces/src/categories/ui/CategoryNewScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.categoriesSurface}.new.title`,
);

const NewCategoryPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { categoryListResult, defaultCurrency } = await loadCategoryNewPage({ locale });

  return (
    <CategoryNewScreen
      categoryListResult={categoryListResult}
      defaultCurrency={defaultCurrency}
      createCategoryAction={createCategory}
    />
  );
};

export default NewCategoryPage;

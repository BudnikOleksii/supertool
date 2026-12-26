import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { updateCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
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

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);
  const category =
    categoryListResult.status === 'success'
      ? categoryListResult.categoryList.find((candidate) => candidate.id === id)
      : undefined;

  if (categoryListResult.status === 'success' && !category) {
    return redirect({ href: ROUTES.categories, locale });
  }

  return (
    <CategoryEditScreen
      category={category}
      categoryListResult={categoryListResult}
      updateCategoryAction={updateCategory}
    />
  );
};

export default EditCategoryPage;

import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { deleteCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { CategoriesScreen } from '@supertool/surfaces/src/categories/ui/CategoriesScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.categoriesSurface}.list.title`,
);

const CategoriesPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  return (
    <CategoriesScreen
      categoriesApi={backendApi.categories}
      deleteCategoryAction={deleteCategory}
      locale={locale}
    />
  );
};

export default CategoriesPage;

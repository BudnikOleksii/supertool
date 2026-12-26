import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { deleteCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { CategoriesScreen } from '@supertool/surfaces/src/categories/ui/CategoriesScreen';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';

interface Props {
  params: Promise<{ locale: string }>;
}

const CategoriesPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const { backendApi } = await getServerPorts();

  return (
    <CategoriesScreen
      categoriesApi={backendApi.categories}
      deleteCategoryAction={deleteCategory}
      locale={locale}
    />
  );
};

export default CategoriesPage;
